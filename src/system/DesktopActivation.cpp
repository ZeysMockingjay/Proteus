#include "DesktopActivation.h"

#ifdef LINUX_DBUS

#include <QCoreApplication>
#include <QDBusConnection>
#include <QDebug>
#include <QElapsedTimer>
#include <QTimer>

namespace
{
constexpr auto NAME = "io.github.zeysmockingjay.Proteus";
constexpr auto PATH = "/io/github/zeysmockingjay/Proteus";
// The message waits at the bus until the name is there, so it comes at once
constexpr int LONGEST = 800;
}

/////////////////////////////////////////////////////////////////////////////////////////
DesktopActivation* DesktopActivation::start(QObject* app, bool isCalled)
{
  auto* self = new DesktopActivation(app);
  QDBusConnection bus = QDBusConnection::sessionBus();
  // With a second profile, the first Proteus has the name already
  if (!bus.registerObject(PATH, app, QDBusConnection::ExportAdaptors) || !bus.registerService(NAME))
  {
    qInfo() << "The desktop starts a second Proteus to wake up this one";
    return self;
  }
  if (isCalled)
  {
    QElapsedTimer time;
    time.start();
    QTimer wake;
    wake.start(LONGEST);
    while (!self->m_called && time.elapsed() < LONGEST)
      QCoreApplication::processEvents(QEventLoop::WaitForMoreEvents | QEventLoop::ExcludeUserInputEvents);
  }
  return self;
}

/////////////////////////////////////////////////////////////////////////////////////////
void DesktopActivation::answer(QObject* app)
{
  delete start(app, true);
  // Waits for the bus, so the answer to the message has been sent as well
  QDBusConnection::sessionBus().unregisterService(NAME);
}

/////////////////////////////////////////////////////////////////////////////////////////
QStringList DesktopActivation::optionsOf(const QString& action)
{
  if (action == "DesktopF")
    return {"fullscreen", "desktop"};
  if (action == "DesktopW")
    return {"windowed", "desktop"};
  if (action == "TVF")
    return {"fullscreen", "tv"};
  if (action == "TVW")
    return {"windowed", "tv"};
  return {};
}

/////////////////////////////////////////////////////////////////////////////////////////
// Lets the window come to the front. Qt reads it from there, see UniqueApplication.
void DesktopActivation::takeToken(const QVariantMap& platformData)
{
  QByteArray token = platformData.value("activation-token").toString().toUtf8();
  if (token.isEmpty())
    token = platformData.value("desktop-startup-id").toString().toUtf8();
  if (!token.isEmpty())
    qputenv("XDG_ACTIVATION_TOKEN", token);
}

void DesktopActivation::Activate(const QVariantMap& platformData)
{
  takeToken(platformData);
  m_called = true;
  emit activated();
}

void DesktopActivation::Open(const QStringList& uris, const QVariantMap& platformData)
{
  Q_UNUSED(uris);
  Activate(platformData);
}

void DesktopActivation::ActivateAction(const QString& name, const QVariantList& parameters, const QVariantMap& platformData)
{
  Q_UNUSED(parameters);
  // Only counts for the start, as with the options of the command line
  if (!m_called)
    m_options = optionsOf(name);
  Activate(platformData);
}

#endif
