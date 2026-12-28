#include <QtTest/QtTest>
#include <QFile>
#include <QJSEngine>

#include "system/DesktopActivation.h"

// The entries in the menu of the icon, and the welcome message
class TestStart : public QObject
{
  Q_OBJECT

private slots:
  // Every entry has to do the same when the desktop calls Proteus as when it runs the command
  void actions()
  {
    QFile file(SOURCE_FOLDER "/proteus/io.github.zeysmockingjay.Proteus.desktop");
    QVERIFY(file.open(QIODevice::ReadOnly));
    QString action;
    QStringList all;
    int seen = 0;
    for (const QByteArray& raw : file.readAll().split('\n'))
    {
      const QString line = QString::fromUtf8(raw).trimmed();
      if (line.startsWith("Actions="))
        all = line.mid(8).split(';', Qt::SkipEmptyParts);
      else if (line.startsWith("[Desktop Action "))
        action = line.mid(16).chopped(1);
      else if (line.startsWith("Exec=") && !action.isEmpty())
      {
        QStringList options = line.mid(5).split(' ', Qt::SkipEmptyParts);
        options.removeFirst();
        for (QString& option : options)
          option.remove(0, 2);      // the parser wants the names without "--"
        QCOMPARE(DesktopActivation::optionsOf(action), options);
        QVERIFY(all.contains(action));
        seen++;
      }
    }
    QVERIFY(seen > 0);
    QCOMPARE(seen, all.size());
    QCOMPARE(DesktopActivation::optionsOf("something else"), QStringList());
  }

  void greeting()
  {
    QFile file(SOURCE_FOLDER "/native/proteusGreeting.js");
    QVERIFY(file.open(QIODevice::ReadOnly));
    QJSEngine engine;
    QVERIFY(!engine.evaluate(QString::fromUtf8(file.readAll())).isError());
    QJSValue greet = engine.globalObject().property("proteusGreeting");
    QVERIFY(greet.isCallable());
    const auto say = [&](const QString& name, int hour) { return greet.call({name, hour}).toString(); };
    QCOMPARE(say("Ada", 8), QString("Good morning, Ada"));
    QCOMPARE(say("", 8), QString("Good morning"));
    QCOMPARE(say("Ada", 12), QString("Time for a break, Ada?"));
    QCOMPARE(say("", 23), QString("One more for tonight?"));
    // A name must not be able to bring in special characters of a replacement
    for (int hour = 0; hour < 24; hour++)
    {
      QVERIFY(say("Ada", hour).contains("Ada"));
      QVERIFY(!say("", hour).contains('{'));
    }
    QCOMPARE(say("$&", 8), QString("Good morning, $&"));
  }
};

QTEST_GUILESS_MAIN(TestStart)
#include "test_start.moc"
