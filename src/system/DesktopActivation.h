#ifndef DESKTOPACTIVATION_H
#define DESKTOPACTIVATION_H

// The way a desktop starts Proteus, or wakes it up (org.freedesktop.Application of the Desktop
// Entry Specification). Without it, every click on the icon starts a second Proteus in a second
// sandbox, only to tell the first one to show its window. That takes a quarter of a second.
#ifdef LINUX_DBUS

#include <QDBusAbstractAdaptor>
#include <QStringList>
#include <QVariantMap>

class DesktopActivation : public QDBusAbstractAdaptor
{
  Q_OBJECT
  Q_CLASSINFO("D-Bus Interface", "org.freedesktop.Application")

public:
  // With "isCalled", the desktop has started this program to deliver a message, which is waited for
  // and answered here. An entry of the menu of the icon ends up in options().
  static DesktopActivation* start(QObject* app, bool isCalled);
  QStringList options() const { return m_options; }

  // Only takes the message, for a Proteus that is already running
  static void answer(QObject* app);

  // The options of the command line that an entry of that menu stands for
  static QStringList optionsOf(const QString& action);

public slots:
  void Activate(const QVariantMap& platformData);
  void Open(const QStringList& uris, const QVariantMap& platformData);
  void ActivateAction(const QString& name, const QVariantList& parameters, const QVariantMap& platformData);

signals:
  void activated();

private:
  explicit DesktopActivation(QObject* app) : QDBusAbstractAdaptor(app) {}
  void takeToken(const QVariantMap& platformData);

  QStringList m_options;
  bool m_called = false;
};

#endif
#endif
