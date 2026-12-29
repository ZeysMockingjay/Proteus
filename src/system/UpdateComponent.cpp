#include "UpdateComponent.h"

#include <QCoreApplication>
#include <QDebug>
#include <QDir>
#include <QFile>
#include <QHostAddress>
#include <QProcess>
#include <QStandardPaths>

#include "Paths.h"
#include "ReleaseUpdater.h"
#include "Version.h"
#include "core/ProfileManager.h"
#include "player/PlayerComponent.h"
#include "settings/SettingsComponent.h"
#include "settings/SettingsSection.h"

#ifdef LINUX_DBUS
#include <fcntl.h>
#include <sys/file.h>

#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusMetaType>
#include <QDBusObjectPath>
#include <QDBusPendingCallWatcher>
#include <QDBusPendingReply>
#include <QDBusUnixFileDescriptor>

static const QString PORTAL = QStringLiteral("org.freedesktop.portal.Flatpak");
static const QString PORTAL_PATH = QStringLiteral("/org/freedesktop/portal/Flatpak");
static const QString MONITOR = QStringLiteral("org.freedesktop.portal.Flatpak.UpdateMonitor");
#endif

static const char* FEED = "https://api.github.com/repos/ZeysMockingjay/Proteus/releases/latest";
static const int FIRST_CHECK = 20 * 1000;           // the start has priority
static const int NEXT_CHECK = 6 * 60 * 60 * 1000;

///////////////////////////////////////////////////////////////////////////////////////////////////
UpdateComponent::UpdateComponent(QObject* parent) : ComponentBase(parent)
{
}

///////////////////////////////////////////////////////////////////////////////////////////////////
bool UpdateComponent::componentInitialize()
{
  return true;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
bool UpdateComponent::isWanted() const
{
  return SettingsComponent::Get().value(SETTINGS_SECTION_MAIN, "checkForUpdates").toBool();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::componentPostInitialize()
{
  connect(&PlayerComponent::Get(), &PlayerComponent::filmOpened, this, [this](bool open) {
    m_filmOpen = open;
    m_filmPaused = false;
    if (!open && m_waiting)
      whenFree();
  });
  // A paused film doesn't mind the download either
  connect(&PlayerComponent::Get(), &PlayerComponent::playing, this, [this]() { m_filmPaused = false; });
  connect(&PlayerComponent::Get(), &PlayerComponent::paused, this, [this]() {
    m_filmPaused = true;
    if (m_waiting)
      whenFree();
  });

  m_timer.setSingleShot(true);
  connect(&m_timer, &QTimer::timeout, this, [this]() {
    m_timer.start(NEXT_CHECK);
    if (isWanted())
      whenFree();
  });

#ifdef Q_OS_WIN
  // A copy that is carried around has no installer. One for all users needs an administrator, and
  // so it only gets updated on request.
  if (!Paths::isPortableMode())
  {
    QUrl feed(FEED);
    // For tests: a server on this computer
    const QUrl other(qEnvironmentVariable("PROTEUS_UPDATE_FEED"));
    if (other.isValid() && QHostAddress(other.host()).isLoopback())
      feed = other;

    m_releases = new ReleaseUpdater(feed, QStringLiteral("-setup.exe"), Version::GetProteusVersion(),
                                    Paths::globalCacheDir(QStringLiteral("updates")), this);
    connect(m_releases, &ReleaseUpdater::nothingNew, this, [this]() { setState("current"); });
    connect(m_releases, &ReleaseUpdater::failed, this, [this]() { setState("failed"); });
    connect(m_releases, &ReleaseUpdater::loading, this, [this](const QString& version, int percent) { setState("loading", version, percent); });
    connect(m_releases, &ReleaseUpdater::ready, this, [this](const QString& version, const QString& file) {
      m_file = file;
      setState("ready", version);
    });
    connect(qApp, &QCoreApplication::aboutToQuit, this, [this]() {
      const QString own = QDir::cleanPath(QStandardPaths::writableLocation(QStandardPaths::GenericDataLocation));
      if (isReady() && isWanted() && QCoreApplication::applicationDirPath().startsWith(own, Qt::CaseInsensitive))
        runInstaller(false);
    });
    setState("current");
    m_timer.start(other.isValid() ? 1000 : FIRST_CHECK);
  }
#endif

#ifdef LINUX_DBUS
  if (QFile::exists(QStringLiteral("/.flatpak-info")))
    watchPortal();
#endif
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::setState(const QString& state, const QString& version, int percent)
{
  if (state == m_state && version == m_version && percent == m_percent)
    return;
  m_state = state;
  m_version = version;
  m_percent = percent;
  emit statusChanged(status());
  emit changed();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
QVariantMap UpdateComponent::status() const
{
  return { { "state", m_state }, { "version", m_version }, { "percent", m_percent } };
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::check()
{
  if (m_state == "off" || m_state == "ready" || m_state == "loading")
    return;
  if (m_releases)
  {
    setState("checking");
    m_releases->check();
  }
#ifdef LINUX_DBUS
  // Flatpak tells by itself when there is something new, but only looks every half hour. Asked for
  // an update, it looks at once, and answers if there is nothing to do.
  else if (!m_monitor.isEmpty() && m_state != "checking")
  {
    installFromPortal();
  }
#endif
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::whenFree()
{
  m_waiting = m_filmOpen && !m_filmPaused;
  if (!m_waiting)
    check();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::runInstaller(bool startAgain)
{
  const QString file = m_file;
  m_file.clear();
  if (file.isEmpty() || !QFile::exists(file))
    return;

  // It waits for the end of this program by itself
  QStringList arguments = { "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/CLOSEAPPLICATIONS", "/SP-" };
  if (startAgain)
    arguments << "/STARTAGAIN=1";
  if (!QProcess::startDetached(file, arguments))
    qWarning() << "Update: the installer did not start";
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::restart()
{
  if (!isReady())
    return;

  if (m_releases)
    runInstaller(true);

#ifdef LINUX_DBUS
  if (!m_monitor.isEmpty())
  {
    // A new sandbox with the new version. It waits until this one has ended.
    qDBusRegisterMetaType<QList<QByteArray>>();
    qDBusRegisterMetaType<QMap<uint, QDBusUnixFileDescriptor>>();
    qDBusRegisterMetaType<QMap<QString, QString>>();
    auto text = [](const QByteArray& s) { return s + '\0'; };
    // The new version waits until this one has ended. The system gives the lock back at that moment.
    const QByteArray lockFile = QFile::encodeName(ProfileManager::activeProfile().dataDir(QStringLiteral("restart.lock")));
    const int lock = ::open(lockFile.constData(), O_CREAT | O_RDWR | O_CLOEXEC, 0600);
    if (lock >= 0)
      ::flock(lock, LOCK_EX | LOCK_NB);
    // With the same options as this time
    QList<QByteArray> command = { text("sh"), text("-c"), text("flock -w 8 \"$0\" true || sleep 2; exec jellyfin-desktop \"$@\""), text(lockFile) };
    // Not QCoreApplication::arguments(): that also has the options for the browser engine, which
    // Proteus adds itself and doesn't accept from outside
    QFile started(QStringLiteral("/proc/self/cmdline"));
    if (started.open(QIODevice::ReadOnly))
    {
      QList<QByteArray> arguments = started.readAll().split('\0');
      arguments.removeLast(); // after the last end
      for (const QByteArray& argument : arguments.mid(1))
        command << text(argument);
    }
    const uint LATEST_VERSION = 2;
    QDBusMessage call = QDBusMessage::createMethodCall(PORTAL, PORTAL_PATH, PORTAL, QStringLiteral("Spawn"));
    call << text("/")
         << QVariant::fromValue(command)
         << QVariant::fromValue(QMap<uint, QDBusUnixFileDescriptor>())
         << QVariant::fromValue(QMap<QString, QString>()) << LATEST_VERSION << QVariantMap();
    const QDBusMessage answer = QDBusConnection::sessionBus().call(call, QDBus::Block, 5000);
    if (answer.type() == QDBusMessage::ErrorMessage)
    {
      qWarning() << "Update: could not start again:" << answer.errorMessage();
      return;
    }
  }
#endif

  QCoreApplication::quit();
}

#ifdef LINUX_DBUS
///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::watchPortal()
{
  QDBusMessage call = QDBusMessage::createMethodCall(PORTAL, PORTAL_PATH, PORTAL, QStringLiteral("CreateUpdateMonitor"));
  call << QVariantMap();
  auto* watcher = new QDBusPendingCallWatcher(QDBusConnection::sessionBus().asyncCall(call), this);
  connect(watcher, &QDBusPendingCallWatcher::finished, this, [this, watcher]() {
    const QDBusPendingReply<QDBusObjectPath> reply = *watcher;
    watcher->deleteLater();
    if (reply.isError())
    {
      qInfo() << "Update: Flatpak does not watch for updates:" << reply.error().message();
      return;
    }
    m_monitor = reply.value().path();
    QDBusConnection bus = QDBusConnection::sessionBus();
    bus.connect(PORTAL, m_monitor, MONITOR, QStringLiteral("UpdateAvailable"), this, SLOT(portalOffers(QVariantMap)));
    bus.connect(PORTAL, m_monitor, MONITOR, QStringLiteral("Progress"), this, SLOT(portalWorks(QVariantMap)));
    setState("current");
  });
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::portalOffers(const QVariantMap& info)
{
  const QString running = info["running-commit"].toString();
  const QString local = info["local-commit"].toString();
  const QString remote = info["remote-commit"].toString();

  // Somebody else has already installed it, the software center for example
  if (!local.isEmpty() && local != running && (remote.isEmpty() || local == remote))
  {
    setState("ready");
    return;
  }
  m_portalOffers = true;
  qInfo() << "Update: Flatpak has a new version";
  if (isWanted())
    m_timer.start(FIRST_CHECK);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::installFromPortal()
{
  setState(m_portalOffers ? "loading" : "checking");
  QDBusMessage call = QDBusMessage::createMethodCall(PORTAL, m_monitor, MONITOR, QStringLiteral("Update"));
  call << QString() << QVariantMap();
  auto* watcher = new QDBusPendingCallWatcher(QDBusConnection::sessionBus().asyncCall(call), this);
  connect(watcher, &QDBusPendingCallWatcher::finished, this, [this, watcher]() {
    const QDBusPendingReply<> reply = *watcher;
    watcher->deleteLater();
    if (reply.isError())
    {
      qWarning() << "Update failed:" << reply.error().message();
      setState("failed");
    }
  });
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void UpdateComponent::portalWorks(const QVariantMap& info)
{
  enum { Running, Nothing, Done, Failed };
  switch (info["status"].toUInt())
  {
    case Running:
      if (m_portalOffers || info["progress"].toUInt() > 0)
        setState("loading", {}, int(info["progress"].toUInt()));
      break;
    case Nothing:
      m_portalOffers = false;
      setState("current");
      break;
    case Done:
      m_portalOffers = false;
      setState("ready");
      break;
    default:
      qWarning() << "Update failed:" << info["error_message"].toString();
      setState("failed");
  }
}
#endif
