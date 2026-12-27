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

  // The page moves by the same way with every picture, although the reports of a touchpad come at
  // other times than the pictures, and never quite on time
  void fingerIsEven()
  {
    const int late[] = {0, 2, 1, 3, 0, 1};
    Finger finger;
    finger.begin();
    int report = 0, sum = 0;
    for (int i = 1; i <= 60; i++)
    {
      const double picture = i * 16.666;
      // What has arrived 4 ms before the picture begins
      for (; report * 10 + late[report % 6] < picture - 4; report++)
        finger.add(5000 + report * 10, report * 10 + late[report % 6], QPointF(0, -12));
      const int way = finger.advance(picture).y();
      sum += way;
      if (i > 4)
        QVERIFY2(std::abs(way + 20) <= 1, qPrintable(QString("%1: %2").arg(i).arg(way)));
    }
    // Hardly behind the finger, and never far ahead of it
    QVERIFY(std::abs(sum - report * -12) < 14);
    QCOMPARE(sum + finger.finish().y(), report * -12.0);
  }

  // It stops with the finger, and does not move back for the little that it was ahead
  void fingerStops()
  {
    Finger finger;
    finger.begin();
    int sum = 0, report = 0;
    for (int i = 1; i <= 40; i++)
    {
      const double picture = i * 16.666;
      for (; report < 30 && report * 10 < picture - 4; report++)
        finger.add(report * 10, report * 10, QPointF(0, -12));
      const int way = finger.advance(picture).y();
      QVERIFY(way <= 0);
      if (i > 20)
        QCOMPARE(way, 0);
      sum += way;
    }
    QVERIFY(sum <= -30 * 12 && sum > -30 * 12 - 20);
  }

  void fingerTurnsAround()
  {
    Finger finger;
    finger.begin();
    for (int i = 0; i < 20; i++)
      finger.add(i * 10, i * 10, QPointF(0, -12));
    QVERIFY(finger.advance(200).y() < 0);
    for (int i = 20; i < 23; i++)
      finger.add(i * 10, i * 10, QPointF(0, 12));
    QVERIFY(finger.advance(230).y() > 0);
  }
};

QTEST_GUILESS_MAIN(TestWindow)
#include "test_window.moc"
