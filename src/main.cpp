#include <QGuiApplication>
#include <QApplication>
#include <QFileInfo>
#include <QIcon>
#include <QImageReader>
#include <QQuickImageProvider>
#include <QtQml>
#include <memory>
#ifdef __GLIBC__
#include <malloc.h>
#endif
#include <optional>
#include <Qt>
#include <QtWebEngineQuick>
#include <qtwebenginecoreglobal.h>
#include <QtWebEngineCore/QWebEngineProfile>
#include <QtWebEngineCore/QWebEngineScript>
#include <QCommandLineOption>
#include <QDebug>
#include <QScreen>
#include <QSettings>
#include <QThreadPool>
#include <QTimer>

#include "shared/Names.h"
#include "system/SystemComponent.h"
#ifdef LINUX_DBUS
#include "system/DesktopActivation.h"
#include "system/ScreenReaderWatch.h"
#endif
#include "Paths.h"
#include "core/ProfileManager.h"
#include "player/PlayerComponent.h"
#include "player/OpenGLDetect.h"
#include "display/DisplayComponent.h"
#include "Version.h"
#include "settings/SettingsComponent.h"
#include "settings/SettingsSection.h"
#include "ui/EventFilter.h"
#include "ui/Scrolling.h"
#include "ui/WindowFrame.h"
#include "ui/WindowManager.h"
#include "Globals.h"
#include "ui/ErrorMessage.h"
#include "UniqueApplication.h"
#include "utils/Log.h"

#ifdef Q_OS_MAC
#include "PFMoveApplication.h"
#endif

#if defined(Q_OS_MAC) || defined(Q_OS_LINUX) || defined(Q_OS_FREEBSD)
#include "SignalManager.h"
#endif

#ifdef Q_OS_LINUX
#include <QJsonDocument>
#include <QJsonObject>
#include <cstring>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>
#endif

#ifdef Q_OS_WIN
#include <windows.h>
#endif

#if defined(Q_OS_WIN) && defined(_M_X64)
#include <cstdio>

/////////////////////////////////////////////////////////////////////////////////////////
// Check AVX2 support and swap libmpv DLL if needed (before delay-load triggers)
// Only relevant for x64 - ARM64 doesn't have AVX2
static void setupMpvFallback()
{
  // Check if AVX2 is available (PF_AVX2_INSTRUCTIONS_AVAILABLE = 40)
  if (IsProcessorFeaturePresent(40))
  {
    fprintf(stderr, "AVX2 supported, using primary libmpv\n");
    return;
  }

  fprintf(stderr, "AVX2 not supported, checking for fallback libmpv\n");

  // Get application directory
  wchar_t exePath[MAX_PATH];
  GetModuleFileNameW(nullptr, exePath, MAX_PATH);
  std::wstring appDir(exePath);
  size_t lastSlash = appDir.find_last_of(L"\\/");
  if (lastSlash != std::wstring::npos)
    appDir = appDir.substr(0, lastSlash + 1);

  std::wstring fallbackPath = appDir + L"libmpv-fallback.dll";
  std::wstring primaryPath = appDir + L"libmpv-2.dll";

  // Check if fallback exists
  if (GetFileAttributesW(fallbackPath.c_str()) == INVALID_FILE_ATTRIBUTES)
  {
    fprintf(stderr, "No fallback libmpv available\n");
    return;
  }

  // Delete primary and rename fallback
  DeleteFileW(primaryPath.c_str());
  if (MoveFileW(fallbackPath.c_str(), primaryPath.c_str()))
    fprintf(stderr, "Switched to fallback libmpv (non-AVX2)\n");
  else
    fprintf(stderr, "Failed to switch to fallback libmpv\n");
}
#endif

/////////////////////////////////////////////////////////////////////////////////////////
static void preinitQt()
{
  QCoreApplication::setApplicationName(Names::DataName());
  QCoreApplication::setApplicationVersion(Version::GetVersionString());
  QCoreApplication::setOrganizationDomain("jellyfin.org");

#ifdef Q_OS_WIN32
  // Qt 6 uses desktop OpenGL by default on Windows
  // AA_UseOpenGLES and AA_UseDesktopOpenGL are deprecated and ignored
  // No need to set any attributes
#endif
}

/////////////////////////////////////////////////////////////////////////////////////////
char** appendCommandLineArguments(int argc, char **argv, const QStringList& args)
{
  size_t newSize = static_cast<size_t>(argc + args.length() + 1) * sizeof(char*);
  char** newArgv = static_cast<char**>(calloc(1, newSize));
  memcpy(newArgv, argv, static_cast<size_t>(argc) * sizeof(char*));

  int pos = argc;
  for(const QString& str : args)
    newArgv[pos++] = qstrdup(str.toUtf8().data());

  return newArgv;
}

/////////////////////////////////////////////////////////////////////////////////////////
void ShowLicenseInfo()
{
  QFile licenses(":/misc/licenses.txt");
  if (!licenses.open(QIODevice::ReadOnly | QIODevice::Text))
  {
    fprintf(stderr, "Error: Could not open license file\n");
    return;
  }
  QByteArray contents = licenses.readAll();
  printf("%.*s\n", static_cast<int>(contents.size()), contents.data());
}

/////////////////////////////////////////////////////////////////////////////////////////
QStringList g_qtFlags = {
  "--enable-gpu-rasterization",
  "--disable-features=MediaSessionService"
};

/////////////////////////////////////////////////////////////////////////////////////////
static bool readMemorySaver()
{
  const QVariant value = SettingsComponent::readPreinitValue(SETTINGS_SECTION_MAIN, "saveMemory");
  return value.typeId() != QMetaType::Bool || value.toBool();
}

/////////////////////////////////////////////////////////////////////////////////////////
// Qt collects small pictures in large textures, whose size depends on the window. This window
// only has a logo and a few icons, so small ones are enough. This saves about 25 MB of graphics
// memory (measured with Intel graphics).
static void useSmallAtlas()
{
  for (const char* side : { "QSG_ATLAS_WIDTH", "QSG_ATLAS_HEIGHT" })
    if (!qEnvironmentVariableIsSet(side))
      qputenv(side, "512");
}

#ifdef __GLIBC__
/////////////////////////////////////////////////////////////////////////////////////////
// The C library keeps a pool of free memory for nearly every thread, and there are about 80
// of them. Two pools are enough: the large buffers of films don't come from there anyway.
static void useFewMemoryPools()
{
  if (qEnvironmentVariableIsSet("MALLOC_ARENA_MAX"))
    return;

  mallopt(M_ARENA_MAX, 2);
  // For the processes of the web interface
  qputenv("MALLOC_ARENA_MAX", "2");
}

/////////////////////////////////////////////////////////////////////////////////////////
// After the start and after a film, a lot of memory is free but still belongs to the app.
// This gives it back to the system a few seconds later, from a thread in the background.
static void giveBackFreeMemory(QObject* parent)
{
  auto* timer = new QTimer(parent);
  timer->setSingleShot(true);
  timer->setInterval(6000);
  QObject::connect(timer, &QTimer::timeout, parent, []() {
    QThreadPool::globalInstance()->start([]() { malloc_trim(0); });
  });
  QObject::connect(&SystemComponent::Get(), &SystemComponent::pageReported, timer, qOverload<>(&QTimer::start));
  QObject::connect(&PlayerComponent::Get(), &PlayerComponent::stopped, timer, qOverload<>(&QTimer::start));
  // Never while a film is playing
  QObject::connect(&PlayerComponent::Get(), &PlayerComponent::playing, timer, &QTimer::stop);
}
#endif

/////////////////////////////////////////////////////////////////////////////////////////
// The logo that is shown until the first page is there. With a plain image, Qt Quick asks all
// its image plugins which formats they know. That is 30 libraries and 10 MB for one PNG.
class LogoProvider : public QQuickImageProvider
{
public:
  LogoProvider() : QQuickImageProvider(QQuickImageProvider::Image) {}

  QImage requestImage(const QString& id, QSize* size, const QSize& requestedSize) override
  {
    Q_UNUSED(id);
    QImageReader reader(QStringLiteral(":/web-client/extension/logo.png"), "png");
    reader.setAutoDetectImageFormat(false);
    if (requestedSize.height() > 0)
      reader.setScaledSize(QSize(reader.size().width() * requestedSize.height() / reader.size().height(), requestedSize.height()));
    const QImage image = reader.read();
    if (size)
      *size = image.size();
    return image;
  }
};

#ifdef Q_OS_LINUX
/////////////////////////////////////////////////////////////////////////////////////////
// On GNOME, Qt loads all of GTK 3 with its icon themes to look up a few fonts and colors.
// The whole interface is a web page, so that only costs start time (120 ms) and memory
// (20 MB). While the application object is created, this hides the name of the desktop from
// Qt. It then uses the theme of the desktop portal, which provides the file dialogs, on a
// plain base. The window frame stays the same. A theme chosen by the user is kept.
class LightDesktopTheme
{
public:
  LightDesktopTheme() : m_desktop(qgetenv("XDG_CURRENT_DESKTOP"))
  {
    m_active = m_desktop.toUpper().contains("GNOME") && qEnvironmentVariableIsEmpty("QT_QPA_PLATFORMTHEME");
    if (!m_active)
      return;

    if (qEnvironmentVariableIsEmpty("QT_WAYLAND_DECORATION"))
      qputenv("QT_WAYLAND_DECORATION", "adwaita");
    qputenv("QT_QPA_PLATFORMTHEME", "xdgdesktopportal");
    qputenv("XDG_CURRENT_DESKTOP", "X-Generic");
  }

  ~LightDesktopTheme()
  {
    if (!m_active)
      return;

    qunsetenv("QT_QPA_PLATFORMTHEME");
    qputenv("XDG_CURRENT_DESKTOP", m_desktop);

    // The window frame takes its four icons from this theme in the end. Without a name, it
    // first searches all of "hicolor" for them: thousands of folders, or 150 ms.
    if (QIcon::themeName().isEmpty() || QIcon::themeName() == "hicolor")
      QIcon::setThemeName("Adwaita");
  }

private:
  QByteArray m_desktop;
  bool m_active;
};

/////////////////////////////////////////////////////////////////////////////////////////
// If this profile is already open, its window comes to the front and this program is done.
// UniqueApplication below does the same, but only after Qt WebEngine has started, which takes
// more than half a second.
static bool askRunningProteus(bool onlyLook = false)
{
  const QByteArray path = QFile::encodeName(Paths::socketName(SOCKET_NAME));
  sockaddr_un address{};
  address.sun_family = AF_UNIX;
  if (path.size() >= static_cast<qsizetype>(sizeof(address.sun_path)))
    return false;
  std::memcpy(address.sun_path, path.constData(), path.size());

  const int socket = ::socket(AF_UNIX, SOCK_STREAM | SOCK_CLOEXEC, 0);
  if (socket < 0)
    return false;

  QJsonObject message{ { "command", "appStart" } };
  const QString token = qEnvironmentVariable("XDG_ACTIVATION_TOKEN");
  if (!token.isEmpty())
    message.insert("token", token);
  const QByteArray text = QJsonDocument(message).toJson(QJsonDocument::Compact) + "\r\n";

  const bool told = ::connect(socket, reinterpret_cast<sockaddr*>(&address), sizeof(address)) == 0
    && (onlyLook || ::send(socket, text.constData(), text.size(), MSG_NOSIGNAL) == text.size());
  ::close(socket);
  return told;
}

/////////////////////////////////////////////////////////////////////////////////////////
// Everything here is drawn with OpenGL. Qt WebEngine still loads the Vulkan drivers of all
// graphics card makers at every start. Only for NVIDIA it can make use of the answer.
static void skipVulkanDrivers()
{
  if (!QFile::exists("/proc/driver/nvidia") && !qEnvironmentVariableIsSet("VK_DRIVER_FILES")
      && !qEnvironmentVariableIsSet("VK_ICD_FILENAMES") && !qEnvironmentVariableIsSet("VK_LOADER_DRIVERS_DISABLE"))
    qputenv("VK_LOADER_DRIVERS_DISABLE", "*");
}
#endif

/////////////////////////////////////////////////////////////////////////////////////////
int main(int argc, char *argv[])
{
#if defined(Q_OS_WIN) && defined(_M_X64)
  // Must run before any mpv code triggers delay-load
  setupMpvFallback();
#endif

  try
  {
    QCommandLineParser parser;
    parser.setApplicationDescription("Proteus");
    parser.addVersionOption();
    // For the D-Bus service file
    QCommandLineOption calledOption("called-by-desktop");
    calledOption.setFlags(QCommandLineOption::HiddenFromHelp);
    parser.addOption(calledOption);
    parser.addOptions({{{"h", "help"},              "Show this help"},
                       {{"l", "licenses"},          "Show license information"},
                       {"desktop",                  "Start in desktop mode"},
                       {"tv",                       "Start in TV mode"},
                       {"windowed",                 "Start in windowed mode"},
                       {"fullscreen",               "Start in fullscreen"},
                       {"disable-gpu",              "Disable QtWebEngine gpu accel"},
                       {"ignore-certificate-errors", "Ignore certificate errors"}});

    auto scaleOption = QCommandLineOption("scale-factor", "Set to a integer or default auto which controls" \
                                                          "the scale (DPI) of the desktop interface.");
    scaleOption.setValueName("scale");
    scaleOption.setDefaultValue("auto");

    auto platformOption = QCommandLineOption("platform", "Equivalent to QT_QPA_PLATFORM.");
    platformOption.setValueName("platform");
    platformOption.setDefaultValue("default");

    auto devOption = QCommandLineOption("remote-debugging-port", "Port number for devtools.");
    devOption.setValueName("port");

    auto configDirOption = QCommandLineOption("config-dir", "Override config directory path.");
    configDirOption.setValueName("path");

    auto logLevelOption = QCommandLineOption("log-level", "Log level: debug, info, warn, error, fatal (default: error)");
    logLevelOption.setValueName("level");

    auto profileOption = QCommandLineOption("profile", "Use specific profile for this session.");
    profileOption.setValueName("name");

    auto setDefaultProfileOption = QCommandLineOption("set-default-profile", "Set the default profile and exit.");
    setDefaultProfileOption.setValueName("name");

    auto listProfilesOption = QCommandLineOption("list-profiles", "List all profiles and exit.");

    auto deleteProfileOption = QCommandLineOption("delete-profile", "Delete a profile and exit.");
    deleteProfileOption.setValueName("name");

    auto createProfileOption = QCommandLineOption("create-profile", "Create a new profile and exit.");
    createProfileOption.setValueName("name");

    parser.addOption(scaleOption);
    parser.addOption(devOption);
    parser.addOption(platformOption);
    parser.addOption(configDirOption);
    parser.addOption(logLevelOption);
    parser.addOption(profileOption);
    parser.addOption(setDefaultProfileOption);
    parser.addOption(listProfilesOption);
    parser.addOption(deleteProfileOption);
    parser.addOption(createProfileOption);

    char **newArgv = appendCommandLineArguments(argc, argv, g_qtFlags);
    int newArgc = argc + static_cast<int>(g_qtFlags.size());

    preinitQt();

    QStringList arguments;
    for (int i = 0; i < argc; i++)
      arguments << QString::fromLatin1(argv[i]);

    {
      // This is kinda dumb. But in order for the QCommandLineParser
      // to work properly we need to init if before we call process
      // but we don't want to do that for the main application since
      // we need to set the scale factor before we do that. So it becomes
      // a small chicken-or-egg problem, which we "solve" by making
      // this temporary console app.
      //
      QCoreApplication core(newArgc, newArgv);

      // Now parse the command line.
      parser.process(arguments);

      // Detect portable mode while QCoreApplication exists (needed for applicationDirPath)
      Paths::detectAndEnablePortableMode();

#ifdef Q_OS_WIN
      // Disable pipeline cache in portable mode to avoid writing to user's AppData
      if (Paths::isPortableMode())
        qputenv("QSG_RHI_DISABLE_DISK_CACHE", "1");
#endif
    }

    detectOpenGLEarly(parser.value("platform"));
    QQuickWindow::setGraphicsApi(QSGRendererInterface::OpenGL);
    QCoreApplication::setAttribute(Qt::AA_ShareOpenGLContexts);

    if (parser.isSet("help"))
    {
      // Get Qt's generated help, insert section header before profile options
      QString help = parser.helpText();
      help.replace("  --profile", "\nProfile Options:\n  --profile");
      printf("%s", qPrintable(help));
      return EXIT_SUCCESS;
    }

    if (parser.isSet("licenses"))
    {
      ShowLicenseInfo();
      return EXIT_SUCCESS;
    }

    // Set QSettings path for portable mode
    if (Paths::isPortableMode())
    {
      QSettings::setPath(QSettings::NativeFormat, QSettings::UserScope,
                         Paths::globalDataDir());
    }

    // Handle config-dir (overrides portable mode if explicitly set)
    auto configDir = parser.value("config-dir");
    if (!configDir.isEmpty())
    {
      QFileInfo fi(configDir);
      QString absPath = fi.absoluteFilePath();
      QDir parentDir = fi.dir();

      if (!parentDir.exists())
      {
        fprintf(stderr, "Config directory parent does not exist: %s\n", qPrintable(parentDir.absolutePath()));
        return EXIT_FAILURE;
      }

      Paths::setConfigDir(absPath);
      QSettings::setPath(QSettings::NativeFormat, QSettings::UserScope, absPath);
    }

    // Handle --list-profiles
    if (parser.isSet("list-profiles"))
    {
      auto allProfiles = ProfileManager::profiles();
      auto defaultProf = ProfileManager::defaultProfile();
      if (allProfiles.isEmpty())
      {
        printf("No profiles found.\n");
      }
      else
      {
        for (const Profile& p : allProfiles)
        {
          QString marker = (defaultProf && p.name() == defaultProf->name()) ? " *" : "";
          printf("%s%s\n", qPrintable(p.name()), qPrintable(marker));
        }
      }
      return EXIT_SUCCESS;
    }

    // Handle --create-profile
    if (parser.isSet("create-profile"))
    {
      QString name = parser.value("create-profile");
      if (name.isEmpty())
      {
        fprintf(stderr, "Profile name is required\n");
        return EXIT_FAILURE;
      }
      if (ProfileManager::profileByName(name))
      {
        fprintf(stderr, "Profile already exists: %s\n", qPrintable(name));
        return EXIT_FAILURE;
      }
      ProfileManager::createProfile(name);
      printf("Created profile: %s\n", qPrintable(name));
      return EXIT_SUCCESS;
    }

    // Handle --delete-profile
    if (parser.isSet("delete-profile"))
    {
      QString name = parser.value("delete-profile");
      auto profile = ProfileManager::profileByName(name);
      if (!profile)
      {
        fprintf(stderr, "Profile not found: %s\n", qPrintable(name));
        return EXIT_FAILURE;
      }
      if (!ProfileManager::deleteProfile(*profile))
      {
        fprintf(stderr, "Failed to delete profile: %s\n", qPrintable(name));
        return EXIT_FAILURE;
      }
      printf("Deleted profile: %s\n", qPrintable(name));
      return EXIT_SUCCESS;
    }

    // Handle --set-default-profile
    if (parser.isSet("set-default-profile"))
    {
      QString name = parser.value("set-default-profile");
      auto profile = ProfileManager::profileByName(name);
      if (!profile)
      {
        fprintf(stderr, "Profile not found: %s\n", qPrintable(name));
        return EXIT_FAILURE;
      }
      ProfileManager::setDefaultProfile(*profile);
      printf("Default profile set to: %s\n", qPrintable(name));
      return EXIT_SUCCESS;
    }

    // Determine which profile to use for this session
    std::optional<Profile> activeProfile;

    // --profile overrides everything
    if (parser.isSet("profile"))
    {
      QString name = parser.value("profile");
      activeProfile = ProfileManager::profileByName(name);
      if (!activeProfile)
      {
        fprintf(stderr, "Profile not found: %s\n", qPrintable(name));
        return EXIT_FAILURE;
      }
    }
    else
    {
      // Try default profile
      activeProfile = ProfileManager::defaultProfile();

      // Try first available profile
      if (!activeProfile)
      {
        auto allProfiles = ProfileManager::profiles();
        if (!allProfiles.isEmpty())
          activeProfile = allProfiles.first();
      }

      // Create new profile if none exist
      if (!activeProfile)
        activeProfile = ProfileManager::createProfile("Default");

      // Update default
      ProfileManager::setDefaultProfile(*activeProfile);
    }

    ProfileManager::Get().setActiveProfile(*activeProfile);

#ifdef Q_OS_LINUX
#ifdef LINUX_DBUS
    // The desktop couldn't reach the running one: it is older than 1.3.0, and was still open during
    // the update. This one answers instead and passes it on. Without an answer, the icon does
    // nothing for two minutes.
    if (parser.isSet(calledOption) && askRunningProteus(true))
    {
      QCoreApplication messenger(argc, argv);
      DesktopActivation::answer(&messenger);
    }
#endif
    if (askRunningProteus())
      return EXIT_SUCCESS;
#endif

    // Now everything else - all paths are profile-specific from here on
    QString logLevel = parser.value("log-level");
    if (parser.isSet("log-level") && (logLevel.isEmpty() || Log::ParseLogLevel(logLevel) == -1))
    {
      fprintf(stderr, "Error: invalid log level '%s'. Valid levels: debug, info, warn, error, fatal\n", qPrintable(logLevel));
      return EXIT_FAILURE;
    }

    if (parser.isSet("log-level"))
      Log::SetLogLevel(logLevel);

    Log::Init();

    auto scale = parser.value("scale-factor");
    if (scale.isEmpty() || scale == "auto")
    {
#if QT_VERSION < QT_VERSION_CHECK(5, 14, 0)
      QCoreApplication::setAttribute(Qt::AA_EnableHighDpiScaling);
#endif
    }
    else if (scale != "none")
    {
      qputenv("QT_SCALE_FACTOR", scale.toUtf8());
    }

    auto platform = parser.value("platform");
    if (!(platform.isEmpty() || platform == "default"))
    {
      qputenv("QT_QPA_PLATFORM", platform.toUtf8());
    }
#if defined(Q_OS_UNIX) && !defined(Q_OS_DARWIN) && !defined(Q_OS_ANDROID) && QT_VERSION < QT_VERSION_CHECK(6, 5, 0)
    // Force xcb on Qt < 6.5 due to mpvqt wayland requiring >=6.5
    else if (platform.isEmpty() || platform == "default")
    {
      qputenv("QT_QPA_PLATFORM", "xcb");
    }
#endif

    QStringList chromiumFlags;
#ifdef Q_OS_LINUX
    // Disable QtWebEngine's automatic MPRIS registration - we handle it ourselves
    chromiumFlags << "--disable-features=MediaSessionService,HardwareMediaKeyHandling";
#endif
    // Lists, menus and windows inside of a page get a finished picture that is only moved, as the page itself does.
    // Otherwise all of it is drawn again for each step, and every eighth picture was missing. (The browser
    // does this by itself on fine screens. On others it prefers coloured edges on letters, which it can't have then.)
    chromiumFlags << "--enable-prefer-compositing-to-lcd-text";
    useSmallAtlas();
    if (readMemorySaver())
    {
      // Lets proteusMemory.js clean up the memory of the scripts while nobody uses the page. So there is
      // less need to do that in the middle of a page change, where it takes up to a quarter of a second.
      chromiumFlags << "--js-flags=--expose-gc,--heap-growing-percent=200";
#ifdef __GLIBC__
      useFewMemoryPools();
#endif
#ifdef Q_OS_LINUX
      // Qt stops drawing if the desktop is silent for 0.1 seconds. A busy one often is.
      if (!qEnvironmentVariableIsSet("QT_WAYLAND_FRAME_CALLBACK_TIMEOUT"))
        qputenv("QT_WAYLAND_FRAME_CALLBACK_TIMEOUT", "500");
#endif
    }

    // Disable pinch-to-zoom if browser zoom is not allowed
    QVariant allowZoom = SettingsComponent::readPreinitValue(SETTINGS_SECTION_MAIN, "allowBrowserZoom");
    if (allowZoom.isValid() && !allowZoom.toBool())
      chromiumFlags << "--disable-pinch";

    if (parser.isSet("ignore-certificate-errors"))
      chromiumFlags << "--ignore-certificate-errors";

#ifdef Q_OS_WIN
    // On Windows QtWebEngine can report no pointer device at all to the page
    // ("(pointer: fine)" and "(any-pointer: fine)" are both false with a mouse attached).
    // jellyfin-web then hides the scroll buttons of horizontal rows and disables mouse
    // dragging. Tell Blink what Windows itself reports. Values are Blink's PointerType
    // bits: 2 = coarse (touch), 4 = fine (mouse).
    const bool hasMouse = GetSystemMetrics(SM_MOUSEPRESENT) != 0;
    const bool hasTouch = GetSystemMetrics(SM_MAXIMUMTOUCHES) > 0;
    const int available = (hasMouse ? 4 : 0) | (hasTouch ? 2 : 0);
    if (available != 0)
    {
      const int primary = hasMouse ? 4 : 2;
      chromiumFlags << QString("--blink-settings=primaryPointerType=%1,availablePointerTypes=%2")
                         .arg(primary).arg(available);
    }
#endif

    // GPU use of the web interface. Settings that were never saved read as JSON null,
    // so they get their default here.
    auto readBoolSetting = [](const char* key, bool defaultValue)
    {
      QVariant value = SettingsComponent::readPreinitValue(SETTINGS_SECTION_MAIN, key);
      return value.typeId() == QMetaType::Bool ? value.toBool() : defaultValue;
    };

    bool webGpu = readBoolSetting("webGpuAcceleration", true) && !parser.isSet("disable-gpu");
    if (!webGpu)
      chromiumFlags << "--disable-gpu";

    QVariant gpuRasterizationValue = SettingsComponent::readPreinitValue(SETTINGS_SECTION_MAIN, "webGpuRasterization");
    QString gpuRasterization = gpuRasterizationValue.typeId() == QMetaType::QString ? gpuRasterizationValue.toString() : "default";
    if (webGpu && gpuRasterization == "enabled")
      chromiumFlags << "--enable-gpu-rasterization";
    else if (webGpu && gpuRasterization == "disabled")
      chromiumFlags << "--disable-gpu-rasterization";

    if (webGpu && !readBoolSetting("webGpuCompositing", true))
      chromiumFlags << "--disable-gpu-compositing";

    if (!chromiumFlags.isEmpty())
    {
      // Keep whatever the user already put in QTWEBENGINE_CHROMIUM_FLAGS instead of
      // replacing it, so flags set in the environment as a workaround for driver bugs
      // (for example --disable-gpu, see #1091) survive when we add our own. The user's
      // flags go last: Chromium lets the last occurrence of a switch win.
      const QByteArray existing = qgetenv("QTWEBENGINE_CHROMIUM_FLAGS").trimmed();
      const QByteArray ours = chromiumFlags.join(" ").toUtf8();
      qputenv("QTWEBENGINE_CHROMIUM_FLAGS", existing.isEmpty() ? ours : ours + " " + existing);
    }

    if (parser.isSet("remote-debugging-port"))
      qputenv("QTWEBENGINE_REMOTE_DEBUGGING", parser.value("remote-debugging-port").toUtf8());

#ifdef Q_OS_LINUX
    skipVulkanDrivers();
    auto lightTheme = std::make_unique<LightDesktopTheme>();
#endif

    QtWebEngineQuick::initialize();
    QApplication app(newArgc, newArgv);

#ifdef Q_OS_LINUX
    lightTheme.reset();
#endif
#ifdef LINUX_DBUS
    ScreenReaderWatch::start(&app);
#endif

#if defined(Q_OS_WIN)
    // Setting window icon on OSX will break user ability to change it
    app.setWindowIcon(QIcon(":/images/icon.png"));
#endif

#if defined(Q_OS_LINUX) || defined(Q_OS_FREEBSD)
  	// Set window icon on Linux using system icon theme
  	app.setWindowIcon(QIcon::fromTheme("io.github.zeysmockingjay.Proteus", QIcon(":/images/icon.png")));
    // Set app id for Wayland compositor window icon
    app.setDesktopFileName("io.github.zeysmockingjay.Proteus");
#endif

#if defined(Q_OS_MAC) && defined(NDEBUG)
    PFMoveToApplicationsFolderIfNecessary();
#endif

    UniqueApplication* uniqueApp = new UniqueApplication(&app);
    if (!uniqueApp->ensureUnique())
    {
      Log::Cleanup();
      return EXIT_SUCCESS;
    }

#ifdef Q_OS_UNIX
    // install signals handlers for proper app closing.
    SignalManager signalManager(&app);
    Q_UNUSED(signalManager);
#endif

    detectOpenGLLate();

    // Initialize all the components. This needs to be done
    // early since most everything else relies on it
    //
    ComponentManager::Get().initialize();

    // Rotate temp log to main log file and rotate old logs
    Log::RotateLog();

    qInfo() << "Config directory:" << qPrintable(ProfileManager::activeProfile().dataDir());

    Log::ApplyConfigLogLevel();

    SettingsComponent::Get().setCommandLineValues(parser.optionNames());
#ifdef LINUX_DBUS
    DesktopActivation* desktop = DesktopActivation::start(&app, parser.isSet(calledOption));
    SettingsComponent::Get().setCommandLineValues(desktop->options());
#endif

    // load QtWebChannel so that we can register our components with it.
    QQmlApplicationEngine *engine = Globals::Engine();

    Globals::SetContextProperty("components", &ComponentManager::Get().getQmlPropertyMap());

    // The window bar and the frame that Proteus draws itself
    WindowFrame::Get().prepare();
    Globals::SetContextProperty("windowFrame", &WindowFrame::Get());
    qmlRegisterType<CornerCut>("Konvergo", 1, 0, "CornerCut");

    // the only way to detect if QML parsing fails is to hook to this signal and then see
    // if we get a valid object passed to it. Any error messages will be reported on stderr
    // but since no normal user should ever see this it should be fine
    //
    QObject::connect(engine, &QQmlApplicationEngine::objectCreated, [&](QObject* object, const QUrl& url)
    {
      Q_UNUSED(url);

      if (object == nullptr)
        throw FatalException(QObject::tr("Failed to parse application engine script."));

      QQuickWindow* window = Globals::MainWindow();

      // Set window flags for proper popup handling (e.g., WebEngineView dropdowns)
      window->setFlags(window->flags() | Qt::WindowFullscreenButtonHint);

      // Install event filter for proper event handling
      window->installEventFilter(new EventFilter(window));

      // Install application event filter to catch popup window creation early
      class PopupFixer : public QObject {
        QQuickWindow* m_mainWindow;
      public:
        PopupFixer(QQuickWindow* mainWin) : m_mainWindow(mainWin) {}
        bool eventFilter(QObject* obj, QEvent* event) override {
          auto* win = qobject_cast<QWindow*>(obj);
          if (!win || win == m_mainWindow) {
            return QObject::eventFilter(obj, event);
          }

          // Fix WebEngineView popup flags to accept focus
          if (event->type() == QEvent::Show) {
            Qt::WindowFlags flags = win->flags();

            // WebEngine <select> popups: frameless, always-on-top, WindowDoesNotAcceptFocus,
            // type varies by QT version, match all known variants
            const auto windowType = flags & Qt::WindowType_Mask;
            bool isWebEnginePopup = (windowType == Qt::Tool ||
                                     windowType == Qt::Popup ||
                                     windowType == Qt::ToolTip) &&
                                    (flags & Qt::FramelessWindowHint) &&
                                    (flags & Qt::WindowStaysOnTopHint) &&
                                    (flags & Qt::WindowDoesNotAcceptFocus);

            if (!isWebEnginePopup) {
              return QObject::eventFilter(obj, event);
            }

            if (win->transientParent() == nullptr) {
              win->setTransientParent(m_mainWindow);
            }

            if (win->modality() != Qt::NonModal) {
              win->setModality(Qt::NonModal);
            }

            // Make it a focusable Qt::Popup (xdg_popup on Wayland). Clear the whole
            // type mask: "&= ~Qt::Tool" would leave Qt::ToolTip unchanged.
            flags &= ~Qt::WindowType_Mask;
            flags |= Qt::Popup;
            flags &= ~Qt::WindowDoesNotAcceptFocus;
            win->setFlags(flags);
          }

          return QObject::eventFilter(obj, event);
        }
      };
      app.installEventFilter(new PopupFixer(window));

      QObject* webChannel = qvariant_cast<QObject*>(window->property("webChannel"));
      Q_ASSERT(webChannel);
      ComponentManager::Get().setWebChannel(qobject_cast<QWebChannel*>(webChannel));

      auto* scrolling = new Scrolling(window);
      window->installEventFilter(scrolling);

      // Initialize WindowManager with window reference
      WindowFrame::Get().setWindow(window);
      WindowManager::Get().initializeWindow(window);

      // The browser starts as soon as the window shows its first picture: the logo and the welcome message.
      // It takes a third of a second, and nothing else happens in this thread until then.
      auto* starter = new QTimer(window);
      starter->setSingleShot(true);
      auto startEngine = [window, scrolling, starter]()
      {
        if (window->property("isEngineReady").toBool())
          return;
        starter->stop();
        starter->deleteLater();
        // The browser engine has a clock of its own with 60 pictures a second, whatever the screen can do.
        // Without it, it draws whenever the window wants a picture, which is what the screen does.
        double fastest = 0;
        for (const QScreen* screen : QGuiApplication::screens())
          fastest = qMax(fastest, screen->refreshRate());
        if (fastest > 62 && SettingsComponent::Get().value(SETTINGS_SECTION_MAIN, "fullRefreshRate").toBool())
        {
          qputenv("QTWEBENGINE_CHROMIUM_FLAGS", "--disable-frame-rate-limit " + qgetenv("QTWEBENGINE_CHROMIUM_FLAGS"));
          scrolling->followWindow();
          SystemComponent::Get().setPictureRate(fastest);
        }
        QWebEngineProfile* defaultProfile = QWebEngineProfile::defaultProfile();
        defaultProfile->setCachePath(ProfileManager::activeProfile().cacheDir("QtWebEngine"));
        defaultProfile->setPersistentStoragePath(ProfileManager::activeProfile().dataDir("QtWebEngine"));
        defaultProfile->setHttpUserAgent(SystemComponent::Get().getUserAgent());
        window->setProperty("isEngineReady", true);
        scrolling->setPage(window->findChild<QQuickItem*>("web"));
        WindowManager::Get().findPage();
      };
      // (at once: the second picture can hold up this thread for a tenth of a second, until the desktop wants it)
      QObject::connect(window, &QQuickWindow::frameSwapped, starter, startEngine,
                       static_cast<Qt::ConnectionType>(Qt::QueuedConnection | Qt::SingleShotConnection));
      // For a window that isn't shown
      QObject::connect(starter, &QTimer::timeout, starter, startEngine);
      starter->start(500);

      // Handle other app focus by raising window
      QObject::connect(uniqueApp, &UniqueApplication::otherApplicationStarted, []() {
        WindowManager::Get().raiseWindow();
      });
#ifdef LINUX_DBUS
      QObject::connect(desktop, &DesktopActivation::activated, []() { WindowManager::Get().raiseWindow(); });
#endif
    });
#ifdef __GLIBC__
    if (readMemorySaver())
      giveBackFreeMemory(&app);
#endif

    engine->addImageProvider(QStringLiteral("proteus"), new LogoProvider);
    engine->load(QUrl(QStringLiteral("qrc:/webview.qml")));

    // run our application
    int ret = app.exec();

    delete uniqueApp;
    Globals::EngineDestroy();

    return ret;
  }
  catch (FatalException& e)
  {
    qFatal("Unhandled FatalException: %s", qPrintable(e.message()));
    QApplication errApp(argc, argv);

    auto  msg = new ErrorMessage(e.message(), true);
    msg->show();

    errApp.exec();

    return 1;
  }
}
