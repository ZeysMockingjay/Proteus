#include "WindowFrame.h"

#include <QGuiApplication>
#include <QSGGeometryNode>
#include <QSGMaterial>

#include "settings/SettingsComponent.h"

#ifdef PROTEUS_FRAME
#include <QDBusConnection>
#include <QDBusMessage>
#include <QDBusPendingCallWatcher>
#include <QDBusPendingReply>
#include <QDBusVariant>
#include <dlfcn.h>
#include <qguiapplication_platform.h>
#include <qpa/qplatformwindow.h>
#include <qpa/qplatformwindow_p.h>
#include <wayland-client.h>

struct xdg_toplevel;
#endif

///////////////////////////////////////////////////////////////////////////////////////////////////
WindowFrame& WindowFrame::Get()
{
  static WindowFrame instance;
  return instance;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void WindowFrame::prepare()
{
#ifdef PROTEUS_FRAME
  const QVariant glass = SettingsComponent::Get().value(SETTINGS_SECTION_MAIN, "glassLook");
  m_active = QGuiApplication::platformName() == "wayland"
             && qgetenv("XDG_CURRENT_DESKTOP").toUpper().contains("GNOME")
             && (!glass.isValid() || glass.toBool())
             && qEnvironmentVariableIsEmpty("PROTEUS_SYSTEM_FRAME");
  if (!m_active)
    return;

  // The shadow and the corners are see-through
  QQuickWindow::setDefaultAlphaBuffer(true);
  readDesktopSettings();
#endif
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void WindowFrame::setWindow(QQuickWindow* window)
{
  if (!m_active)
    return;

  m_window = window;
  connect(window, &QWindow::windowStateChanged, this, &WindowFrame::update);
  connect(window, &QWindow::visibilityChanged, this, &WindowFrame::update);
  connect(window, &QWindow::widthChanged, this, &WindowFrame::update);
  connect(window, &QWindow::heightChanged, this, &WindowFrame::update);
  connect(window, &QWindow::activeChanged, this, &WindowFrame::update);
  update();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
QSize WindowFrame::windowSize(const QSize& page) const
{
  return m_active ? page + QSize(2 * m_shadow, 2 * m_shadow + barHeight()) : page;
}

QSize WindowFrame::pageSize(const QSize& window) const
{
  return m_active ? window - QSize(2 * m_shadow, 2 * m_shadow + barHeight()) : window;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void WindowFrame::setLightPage(bool light)
{
  if (light == m_lightPage)
    return;
  m_lightPage = light;
  emit lightPageChanged();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
// "close,minimize:menu" -> the names left or right of the colon that Proteus knows
QStringList WindowFrame::readButtons(const QString& layout, bool left)
{
  static const QStringList known{"minimize", "maximize", "close"};
  QStringList found;
  const auto names = layout.section(':', left ? 0 : 1, left ? 0 : 1).split(',');
  for (const QString& name : names)
  {
    const QString button = name.trimmed();
    if (known.contains(button) && !found.contains(button))
      found << button;
  }
  return found;
}

#ifndef PROTEUS_FRAME

void WindowFrame::update() {}
void WindowFrame::settingChanged(const QString&, const QString&) {}
bool WindowFrame::isTiled() const { return false; }
void WindowFrame::updateRegions() {}
void WindowFrame::readDesktopSettings() {}
void WindowFrame::showMenu(const QPointF&) {}

#else

static QNativeInterface::Private::QWaylandWindow* nativeWindow(QWindow* window)
{
  return window ? window->nativeInterface<QNativeInterface::Private::QWaylandWindow>() : nullptr;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
// The desktop put the window at a side of the screen. Qt knows, but has no public function for
// it, so it is looked up by name: if a later Qt does without it, the window keeps its shadow.
bool WindowFrame::isTiled() const
{
  using Function = int (*)(const void*);
  static const Function states = []
  {
    void* library = dlopen("libQt6WaylandClient.so.6", RTLD_LAZY | RTLD_NOLOAD);
    void* found = library ? dlsym(library, "_ZNK15QtWaylandClient14QWaylandWindow26toplevelWindowTilingStatesEv") : nullptr;
    if (!found)
      qInfo() << "The window can not see that it is at a side of the screen";
    return reinterpret_cast<Function>(found);
  }();
  QPlatformWindow* handle = m_window ? m_window->handle() : nullptr;
  return states && handle && states(dynamic_cast<const void*>(handle)) != 0;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void WindowFrame::update()
{
  auto* native = nativeWindow(m_window);
  if (!native || m_window->visibility() == QWindow::Hidden)
    return;

  const bool floating = !(m_window->windowStates() & (Qt::WindowMaximized | Qt::WindowFullScreen)) && !isTiled();
  const int shadow = floating ? SHADOW : 0;
  if (shadow != m_shadow)
  {
    m_shadow = shadow;
    // This also changes the size of the window, so this function runs once more
    native->setCustomMargins(QMargins(shadow, shadow, shadow, shadow));
    emit shadowChanged();
  }
  updateRegions();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void WindowFrame::updateRegions()
{
  auto* native = nativeWindow(m_window);
  auto* app = qGuiApp->nativeInterface<QNativeInterface::QWaylandApplication>();
  if (!native || !native->surface() || !app || !app->compositor())
    return;

  const QRect all(QPoint(), m_window->size());
  const QRect inner = all.marginsRemoved(QMargins(m_shadow, m_shadow, m_shadow, m_shadow));

  // Clicks into the shadow go to the window behind it, except close to the edge
  m_window->setMask(m_shadow ? QRegion(inner.adjusted(-grip(), -grip(), grip(), grip())) : QRegion());

  // The desktop does not need to draw what is behind this part, and can put a film that fills
  // the screen directly onto it
  wl_region* solid = wl_compositor_create_region(app->compositor());
  const int cut = m_shadow ? radius() : 0;
  wl_region_add(solid, inner.x() + cut, inner.y(), inner.width() - 2 * cut, inner.height());
  if (cut)
    wl_region_add(solid, inner.x(), inner.y() + cut, inner.width(), inner.height() - 2 * cut);
  wl_surface_set_opaque_region(native->surface(), solid);
  wl_region_destroy(solid);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void WindowFrame::showMenu(const QPointF& position)
{
  auto* native = nativeWindow(m_window);
  auto* app = qGuiApp->nativeInterface<QNativeInterface::QWaylandApplication>();
  auto* toplevel = native ? native->surfaceRole<xdg_toplevel>() : nullptr;
  if (!toplevel || !app || !app->lastInputSeat())
    return;

  constexpr uint32_t SHOW_WINDOW_MENU = 4;   // From the xdg-shell protocol
  auto* proxy = reinterpret_cast<wl_proxy*>(toplevel);
  wl_proxy_marshal_flags(proxy, SHOW_WINDOW_MENU, nullptr, wl_proxy_get_version(proxy), 0,
                         app->lastInputSeat(), app->lastInputSerial(),
                         qRound(position.x()), qRound(position.y()));
}

///////////////////////////////////////////////////////////////////////////////////////////////////
// Which buttons, where, and what a double click does
void WindowFrame::readDesktopSettings()
{
  static const QString service = "org.freedesktop.portal.Desktop", path = "/org/freedesktop/portal/desktop",
                       interface = "org.freedesktop.portal.Settings", group = "org.gnome.desktop.wm.preferences";
  QDBusConnection bus = QDBusConnection::sessionBus();

  auto read = [this, bus](const QString& key, auto use)
  {
    QDBusMessage call = QDBusMessage::createMethodCall(service, path, interface, "ReadOne");
    call << group << key;
    auto* watcher = new QDBusPendingCallWatcher(bus.asyncCall(call), this);
    connect(watcher, &QDBusPendingCallWatcher::finished, this, [this, use](QDBusPendingCallWatcher* done)
    {
      const QDBusPendingReply<QDBusVariant> reply = *done;
      if (!reply.isError())
      {
        use(reply.value().variant().toString());
        emit buttonsChanged();
      }
      done->deleteLater();
    });
  };

  read("button-layout", [this](const QString& layout)
  {
    m_left = readButtons(layout, true);
    m_right = readButtons(layout, false);
  });
  read("action-double-click-titlebar", [this](const QString& action) { m_doubleClick = action; });

  static bool connected = false;
  if (!connected)
    connected = bus.connect(service, path, interface, "SettingChanged", this, SLOT(settingChanged(QString,QString)));
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void WindowFrame::settingChanged(const QString& group, const QString& key)
{
  if (group == "org.gnome.desktop.wm.preferences" && (key == "button-layout" || key == "action-double-click-titlebar"))
    readDesktopSettings();
}

#endif

///////////////////////////////////////////////////////////////////////////////////////////////////
// CornerCut
namespace
{
class CutMaterial : public QSGMaterial
{
public:
  CutMaterial() { setFlag(Blending); }
  QSGMaterialType* type() const override
  {
    static QSGMaterialType type;
    return &type;
  }
  QSGMaterialShader* createShader(QSGRendererInterface::RenderMode) const override;
  int compare(const QSGMaterial* other) const override
  {
    const auto* that = static_cast<const CutMaterial*>(other);
    return radius == that->radius ? 0 : radius < that->radius ? -1 : 1;
  }

  float radius = 0;
};

class CutShader : public QSGMaterialShader
{
public:
  CutShader()
  {
    setShaderFileName(VertexStage, QStringLiteral(":/shaders/cornercut.vert.qsb"));
    setShaderFileName(FragmentStage, QStringLiteral(":/shaders/cornercut.frag.qsb"));
    setFlag(UpdatesGraphicsPipelineState);
  }

  bool updateUniformData(RenderState& state, QSGMaterial* material, QSGMaterial*) override
  {
    float* data = reinterpret_cast<float*>(state.uniformData()->data());
    if (state.isMatrixDirty())
      memcpy(data, state.combinedMatrix().constData(), 64);
    data[16] = static_cast<CutMaterial*>(material)->radius;
    data[17] = state.devicePixelRatio();
    return true;
  }

  // Draws nothing, but takes away from what is there
  bool updateGraphicsPipelineState(RenderState&, GraphicsPipelineState* pipeline, QSGMaterial*, QSGMaterial*) override
  {
    pipeline->blendEnable = true;
    pipeline->srcColor = GraphicsPipelineState::Zero;
    pipeline->dstColor = GraphicsPipelineState::OneMinusSrcAlpha;
    return true;
  }
};

QSGMaterialShader* CutMaterial::createShader(QSGRendererInterface::RenderMode) const { return new CutShader; }
}

///////////////////////////////////////////////////////////////////////////////////////////////////
CornerCut::CornerCut(QQuickItem* parent) : QQuickItem(parent)
{
  setFlag(ItemHasContents);
  connect(this, &CornerCut::radiusChanged, this, &QQuickItem::update);
  connect(this, &QQuickItem::widthChanged, this, &QQuickItem::update);
  connect(this, &QQuickItem::heightChanged, this, &QQuickItem::update);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
QSGNode* CornerCut::updatePaintNode(QSGNode* old, UpdatePaintNodeData*)
{
  auto* node = static_cast<QSGGeometryNode*>(old);
  if (m_radius <= 0 || width() <= 0 || height() <= 0)
  {
    delete node;
    return nullptr;
  }
  if (!node)
  {
    node = new QSGGeometryNode;
    auto* geometry = new QSGGeometry(QSGGeometry::defaultAttributes_TexturedPoint2D(), 24);
    geometry->setDrawingMode(QSGGeometry::DrawTriangles);
    node->setGeometry(geometry);
    node->setMaterial(new CutMaterial);
    node->setFlags(QSGNode::OwnsGeometry | QSGNode::OwnsMaterial);
  }

  const float r = m_radius, w = width(), h = height();
  static_cast<CutMaterial*>(node->material())->radius = r;
  auto* point = node->geometry()->vertexDataAsTexturedPoint2D();
  for (int corner = 0; corner < 4; corner++)
  {
    const float x = corner % 2 ? w : 0, y = corner / 2 ? h : 0;               // The corner itself
    const float inX = corner % 2 ? w - r : r, inY = corner / 2 ? h - r : r;   // The middle of its circle
    // The last two values are the distance to the middle
    const QSGGeometry::TexturedPoint2D a{x, y, r, r}, b{inX, y, 0, r}, c{x, inY, r, 0}, d{inX, inY, 0, 0};
    for (const auto& p : {a, b, c, b, d, c})
      *point++ = p;
  }
  node->markDirty(QSGNode::DirtyGeometry | QSGNode::DirtyMaterial);
  return node;
}
