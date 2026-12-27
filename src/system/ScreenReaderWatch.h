#ifndef SCREENREADERWATCH_H
#define SCREENREADERWATCH_H

#ifdef LINUX_DBUS

#include <QAccessible>
#include <QObject>

///////////////////////////////////////////////////////////////////////////////////////////////////
// Prepares the pages for screen readers only while one is there.
//
// Flatpak always tells apps where the accessibility service is, and Qt takes that for a sign
// that somebody uses it. Qt WebEngine then describes every page to the service, again after
// each change. With long pages, that is a fifth of a second of work without any use, and the
// reason for the longest pauses while scrolling.
//
// This asks the service who is listening. Nobody: Qt gets told that accessibility is off.
// As soon as a screen reader or another assistive program comes along, it is switched on.
class ScreenReaderWatch : public QObject, public QAccessible::ActivationObserver
{
  Q_OBJECT

public:
  // Call this right after the application object was created. Does nothing where Qt can find
  // out on its own, which is everywhere outside of Flatpak.
  static void start(QObject* parent);
  ~ScreenReaderWatch() override;

  // Qt switches accessibility on by itself a moment after the start
  void accessibilityActiveChanged(bool active) override;

private Q_SLOTS:
  void listenerAdded();

private:
  explicit ScreenReaderWatch(QObject* parent);
  void setWanted(bool wanted);
  void apply();

  bool m_wanted = false;
};

#endif
#endif
