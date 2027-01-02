#include "ScreenReaderWatch.h"

#ifdef LINUX_DBUS

#include <QDBusArgument>
#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusPendingCall>
#include <QDBusPendingCallWatcher>
#include <QDebug>
#include <private/qguiapplication_p.h>
#include <qpa/qplatformaccessibility.h>
#include <qpa/qplatformintegration.h>

static const QString REGISTRY = QStringLiteral("org.a11y.atspi.Registry");
static const QString REGISTRY_PATH = QStringLiteral("/org/a11y/atspi/registry");

///////////////////////////////////////////////////////////////////////////////////////////////////
void ScreenReaderWatch::start(QObject* parent)
{
  // Qt connects to the service for screen readers when somebody asks for this the first time. If the service is gone
  // and the connection breaks off, while SDL starts to use the D-Bus library in its own thread, both wait for each
  // other forever. So this happens now, while that thread does not exist yet.
  QGuiApplicationPrivate::platformIntegration()->accessibility();

  const QString address = qEnvironmentVariable("AT_SPI_BUS_ADDRESS");
  if (address.isEmpty() || qEnvironmentVariableIsSet("QT_LINUX_ACCESSIBILITY_ALWAYS_ON"))
    return;

  QDBusConnection bus = QDBusConnection::connectToBus(address, QStringLiteral("proteus-accessibility"));
  if (!bus.isConnected())
    return;

  auto* watch = new ScreenReaderWatch(parent);

  // Listen first, then ask, so that nobody gets lost in between
  if (!bus.connect(REGISTRY, REGISTRY_PATH, REGISTRY, QStringLiteral("EventListenerRegistered"),
                   watch, SLOT(listenerAdded())))
    return;

  const QDBusMessage question = QDBusMessage::createMethodCall(REGISTRY, REGISTRY_PATH, REGISTRY,
                                                               QStringLiteral("GetRegisteredEvents"));
  auto* answer = new QDBusPendingCallWatcher(bus.asyncCall(question, 3000), watch);
  connect(answer, &QDBusPendingCallWatcher::finished, watch, [watch, answer]() {
    const QDBusMessage reply = answer->reply();
    answer->deleteLater();

    // Without the service, there is nothing that a screen reader could listen to. If one
    // starts it later on, the signal tells.
    bool nobody = reply.errorName() == QLatin1String("org.freedesktop.DBus.Error.NameHasNoOwner")
      || reply.errorName() == QLatin1String("org.freedesktop.DBus.Error.ServiceUnknown");

    // a(ss) or a(sss): the program and the event it waits for
    if (reply.type() == QDBusMessage::ReplyMessage && !reply.arguments().isEmpty())
    {
      const QDBusArgument list = reply.arguments().constFirst().value<QDBusArgument>();
      if (list.currentType() == QDBusArgument::ArrayType)
      {
        list.beginArray();
        nobody = list.atEnd();
        list.endArray();
      }
    }

    // No clear answer: better too much work than a silent screen reader
    if (!nobody)
      watch->setWanted(true);
  });

  // Until the answer is there. It takes a few milliseconds, the first page a lot longer.
  watch->apply();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
ScreenReaderWatch::ScreenReaderWatch(QObject* parent) : QObject(parent)
{
  QAccessible::installActivationObserver(this);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
ScreenReaderWatch::~ScreenReaderWatch()
{
  QAccessible::removeActivationObserver(this);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ScreenReaderWatch::accessibilityActiveChanged(bool active)
{
  // Later, because the others are still being told about this change
  if (active != m_wanted)
    QMetaObject::invokeMethod(this, &ScreenReaderWatch::apply, Qt::QueuedConnection);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ScreenReaderWatch::listenerAdded()
{
  setWanted(true);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ScreenReaderWatch::setWanted(bool wanted)
{
  m_wanted = wanted;
  apply();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ScreenReaderWatch::apply()
{
  QPlatformAccessibility* accessibility = QGuiApplicationPrivate::platformIntegration()->accessibility();
  if (!accessibility || accessibility->isActive() == m_wanted)
    return;

  qInfo() << "Accessibility:" << (m_wanted ? "on, an assistive program is listening" : "off, nobody is listening");
  accessibility->setActive(m_wanted);
}

#endif
