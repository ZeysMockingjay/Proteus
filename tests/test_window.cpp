#include <QtTest/QtTest>
#include <cmath>

#include "ui/Scrolling.h"
#include "ui/WindowFrame.h"

// The buttons of the window bar, and how a page glides on after a finger
class TestWindow : public QObject
{
  Q_OBJECT

  // A finger that moves with a steady speed, in steps a second
  static Momentum finger(double x, double y, int milliseconds, qint64* end)
  {
    Momentum m;
    m.begin();
    qint64 t = 1000;
    for (; t <= 1000 + milliseconds; t += 10)
      m.add(t, QPointF(x, y) * 0.01);
    *end = t - 10;
    return m;
  }

private slots:
  void buttons_data()
  {
    QTest::addColumn<QString>("layout");
    QTest::addColumn<QStringList>("left");
    QTest::addColumn<QStringList>("right");
    QTest::newRow("ubuntu") << ":minimize,maximize,close" << QStringList{} << QStringList{"minimize", "maximize", "close"};
    QTest::newRow("gnome") << "appmenu:close" << QStringList{} << QStringList{"close"};
    QTest::newRow("left") << "close,minimize,maximize:" << QStringList{"close", "minimize", "maximize"} << QStringList{};
    QTest::newRow("spaces and repeats") << " close , close:icon, minimize" << QStringList{"close"} << QStringList{"minimize"};
    QTest::newRow("empty") << "" << QStringList{} << QStringList{};
  }
  void buttons()
  {
    QFETCH(QString, layout);
    QTEST(WindowFrame::readButtons(layout, true), "left");
    QTEST(WindowFrame::readButtons(layout, false), "right");
  }

  void sizeWithoutOwnFrame()
  {
    const QSize size(1280, 720);
    QCOMPARE(WindowFrame::Get().windowSize(size), size);
    QCOMPARE(WindowFrame::Get().pageSize(size), size);
  }

  void speed()
  {
    qint64 end;
    Momentum m = finger(0, -6000, 200, &end);
    QVERIFY(m.release(end + 5));
    QVERIFY(std::abs(m.speed().y() + 6000) < 60);
    QCOMPARE(m.speed().x(), 0.0);
  }

  void restingFingerDoesNotThrow()
  {
    qint64 end;
    Momentum m = finger(0, -6000, 200, &end);
    QVERIFY(!m.release(end + 80));
    m = finger(0, -100, 200, &end);
    QVERIFY(!m.release(end));
  }

  void nearlyStraight()
  {
    qint64 end;
    Momentum m = finger(900, -6000, 200, &end);
    QVERIFY(m.release(end));
    QCOMPARE(m.speed().x(), 0.0);
    m = finger(5000, -6000, 200, &end);
    QVERIFY(m.release(end));
    QVERIFY(m.speed().x() > 4000);
  }

  // The same way at 60 and at 144 pictures a second, always forwards, and it ends
  void glide()
  {
    int ways[2] = {0, 0};
    const double rates[2] = {60, 144};
    for (int i = 0; i < 2; i++)
    {
      qint64 end;
      Momentum m = finger(0, -6000, 200, &end);
      QVERIFY(m.release(end));
      int pictures = 0, last = 1 << 20;
      while (!m.isOver())
      {
        const QPoint steps = m.advance(1 / rates[i]);
        QVERIFY(steps.y() <= 0);
        QVERIFY(-steps.y() <= last + 1);
        last = -steps.y();
        ways[i] -= steps.y();
        QVERIFY(++pictures < rates[i] * 3);
      }
    }
    QVERIFY(std::abs(ways[0] - ways[1]) < 5);
    QVERIFY(ways[0] > 1700 && ways[0] < 2000);
  }

  // A step of the wheel goes exactly as far as it should, quickly, and most of it at once
  void wheel()
  {
    Momentum m;
    m.push(QPointF(0, -204));
    int way = m.advance(1 / 60.0).y(), pictures = 1;
    QVERIFY(way < -50);
    while (!m.isOver())
    {
      way += m.advance(1 / 60.0).y();
      QVERIFY(++pictures < 20);
    }
    way += m.finish().y();
    QCOMPARE(way, -204);
  }

  void wheelStepsAddUp()
  {
    Momentum m;
    int way = 0;
    for (int i = 0; i < 5; i++)
    {
      m.push(QPointF(0, -204));
      way += m.advance(0.016).y() + m.advance(0.016).y();
    }
    while (!m.isOver())
      way += m.advance(0.016).y();
    way += m.finish().y();
    QVERIFY(std::abs(way + 5 * 204) <= 1);

    // The other direction counts at once
    m.push(QPointF(0, -204));
    m.push(QPointF(0, 204));
    QVERIFY(m.advance(0.016).y() > 50);
  }
};

QTEST_GUILESS_MAIN(TestWindow)
#include "test_window.moc"
