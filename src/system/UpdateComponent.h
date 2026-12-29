#ifndef UPDATECOMPONENT_H
#define UPDATECOMPONENT_H

#include <QTimer>
#include <QVariantMap>

#include "ComponentManager.h"
#include "utils/Utils.h"

class ReleaseUpdater;

///////////////////////////////////////////////////////////////////////////////////////////////////
// Keeps Proteus up to date in the background. The new version is used from the next start on, or
// at once with restart().
//
// Linux: the Flatpak portal watches the place Proteus was installed from, and installs new
// versions from there. The first time, the desktop asks whether Proteus may do that.
// Windows: the installer of the latest release on GitHub is loaded and runs without any window
// after Proteus has ended (see ReleaseUpdater).
class UpdateComponent : public ComponentBase
{
  Q_OBJECT
  DEFINE_SINGLETON(UpdateComponent);

public:
  // A new version is there and waits for the next start
  Q_PROPERTY(bool ready READ isReady NOTIFY changed)

  const char* componentName() override { return "update"; }
  bool componentExport() override { return true; }
  bool componentInitialize() override;
  void componentPostInitialize() override;

  bool isReady() const { return m_state == "ready"; }

  // state: "off" (this installation cannot update itself), "current", "checking", "loading",
  // "ready", "failed". version: the new one, if known. percent: while loading.
  Q_INVOKABLE QVariantMap status() const;
  Q_INVOKABLE void check();
  Q_INVOKABLE void restart();

  Q_SIGNAL void statusChanged(const QVariantMap& status);
  Q_SIGNAL void changed();

private:
  explicit UpdateComponent(QObject* parent = nullptr);
  void setState(const QString& state, const QString& version = {}, int percent = -1);
  bool isWanted() const;
  // Nothing may disturb a film: neither a slower connection nor a question of the desktop
  void whenFree();

  QString m_state = QStringLiteral("off");
  QString m_version;
  int m_percent = -1;
  bool m_filmOpen = false;
  bool m_filmPaused = false;
  bool m_waiting = false;
  QTimer m_timer;

  ReleaseUpdater* m_releases = nullptr;
  QString m_file;
  void runInstaller(bool startAgain);

#ifdef LINUX_DBUS
  void watchPortal();
  void installFromPortal();
  bool m_portalOffers = false;
  QString m_monitor;
private Q_SLOTS:
  void portalOffers(const QVariantMap& info);
  void portalWorks(const QVariantMap& info);
#endif
};

#endif // UPDATECOMPONENT_H
