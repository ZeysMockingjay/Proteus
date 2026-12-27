#ifndef WINDOWFRAME_H
#define WINDOWFRAME_H

#include <QMargins>
#include <QObject>
#include <QPointF>
#include <QQuickItem>
#include <QQuickWindow>
#include <QSize>
#include <QStringList>

// Proteus draws its window bar, shadow and round corners itself (see WindowBar.qml), so that
// they are made of the same glass as the page. It also saves work: with a frame made by Qt,
// every picture is first drawn into a buffer and then copied into the window.
//
// Only for GNOME on Wayland, where programs have to bring their own frame, and only with the
// glass look. Everywhere else the window keeps the frame it had before.
class WindowFrame : public QObject
{
  Q_OBJECT
  Q_PROPERTY(bool active READ active CONSTANT)
  // Space for the shadow around the window, 0 if it fills the screen or a side of it
  Q_PROPERTY(int shadow READ shadow NOTIFY shadowChanged)
  Q_PROPERTY(int radius READ radius CONSTANT)
  Q_PROPERTY(int grip READ grip CONSTANT)
  Q_PROPERTY(int barHeight READ barHeight CONSTANT)
  // As set for all windows of the desktop
  Q_PROPERTY(QStringList leftButtons READ leftButtons NOTIFY buttonsChanged)
  Q_PROPERTY(QStringList rightButtons READ rightButtons NOTIFY buttonsChanged)
  Q_PROPERTY(QString doubleClick READ doubleClick NOTIFY buttonsChanged)
  // The page uses a light theme
  Q_PROPERTY(bool lightPage READ lightPage NOTIFY lightPageChanged)

public:
  static WindowFrame& Get();

  // Before the window is created
  void prepare();
  void setWindow(QQuickWindow* window);

  bool active() const { return m_active; }
  int shadow() const { return m_shadow; }
  int radius() const { return 14; }
  int grip() const { return 10; }
  int barHeight() const { return 38; }
  QStringList leftButtons() const { return m_left; }
  QStringList rightButtons() const { return m_right; }
  QString doubleClick() const { return m_doubleClick; }
  bool lightPage() const { return m_lightPage; }
  void setLightPage(bool light);

  // The settings store the size of the page. The window is larger by its frame.
  QSize windowSize(const QSize& page) const;
  QSize pageSize(const QSize& window) const;

  // The menu of the desktop for this window. The position is one inside of the window.
  Q_INVOKABLE void showMenu(const QPointF& position);

  // At a side of the screen
  bool isTiled() const;

  static QStringList readButtons(const QString& layout, bool left);

signals:
  void shadowChanged();
  void buttonsChanged();
  void lightPageChanged();

private slots:
  void update();
  void settingChanged(const QString& group, const QString& key);

private:
  explicit WindowFrame(QObject* parent = nullptr) : QObject(parent) {}
  void updateRegions();
  void readDesktopSettings();

  static constexpr int SHADOW = 36;

  QQuickWindow* m_window = nullptr;
  bool m_active = false;
  bool m_lightPage = false;
  int m_shadow = 0;
  QStringList m_left;
  QStringList m_right{"minimize", "maximize", "close"};
  QString m_doubleClick = "toggle-maximize";
};

// Cuts the corners off everything that was drawn below it. This needs no extra buffer, and
// works for the page as well as for a film.
class CornerCut : public QQuickItem
{
  Q_OBJECT
  Q_PROPERTY(qreal radius MEMBER m_radius NOTIFY radiusChanged)

public:
  explicit CornerCut(QQuickItem* parent = nullptr);

signals:
  void radiusChanged();

protected:
  QSGNode* updatePaintNode(QSGNode* node, UpdatePaintNodeData* data) override;

private:
  qreal m_radius = 0;
};

#endif // WINDOWFRAME_H
