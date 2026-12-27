#include <QCryptographicHash>
#include <QDir>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QSignalSpy>
#include <QTcpServer>
#include <QTcpSocket>
#include <QTemporaryDir>
#include <QtTest>

#include "system/ReleaseUpdater.h"

// A small web server that plays GitHub
class FakeGitHub : public QTcpServer
{
  Q_OBJECT
public:
  QHash<QByteArray, QByteArray> pages;
  QHash<QByteArray, int> asked;
  int cutAfter = -1;

  FakeGitHub()
  {
    listen(QHostAddress::LocalHost);
    connect(this, &QTcpServer::newConnection, this, [this]() {
      QTcpSocket* socket = nextPendingConnection();
      connect(socket, &QTcpSocket::readyRead, this, [this, socket]() {
        const QByteArray path = socket->readAll().split(' ').value(1);
        asked[path]++;
        const bool there = pages.contains(path);
        QByteArray body = pages.value(path);
        socket->write((there ? "HTTP/1.1 200 OK" : "HTTP/1.1 404 Not Found") + QByteArray("\r\nConnection: close\r\nContent-Length: ")
                      + QByteArray::number(body.size()) + "\r\n\r\n" + (cutAfter >= 0 && path != "/latest" ? body.left(cutAfter) : body));
        socket->disconnectFromHost();
      });
      connect(socket, &QTcpSocket::disconnected, socket, &QObject::deleteLater);
    });
  }
  QString address(const QString& path = {}) const { return QString("http://127.0.0.1:%1%2").arg(serverPort()).arg(path); }

  void release(const QString& version, const QByteArray& file, const QJsonObject& changes = {})
  {
    QJsonObject asset{ { "name", "Proteus-" + version + "-setup.exe" }, { "size", file.size() },
                       { "digest", "sha256:" + QString(QCryptographicHash::hash(file, QCryptographicHash::Sha256).toHex()) },
                       { "browser_download_url", address("/file") } };
    for (auto it = changes.begin(); it != changes.end(); ++it)
      asset[it.key()] = it.value();
    QJsonObject other{ { "name", "Proteus-portable.zip" }, { "size", 3 }, { "browser_download_url", address("/zip") } };
    pages["/latest"] = QJsonDocument(QJsonObject{ { "tag_name", "v" + version }, { "assets", QJsonArray{ other, asset } } }).toJson();
    pages["/file"] = file;
  }
};

class TestUpdate : public QObject
{
  Q_OBJECT

  QTemporaryDir m_folder;
  FakeGitHub* m_github = nullptr;
  ReleaseUpdater* m_updater = nullptr;
  QSignalSpy *m_ready = nullptr, *m_failed = nullptr, *m_nothing = nullptr;

  QStringList files() const { return QDir(m_folder.path()).entryList(QDir::Files); }
  void check()
  {
    m_updater->check();
    QTRY_VERIFY_WITH_TIMEOUT(!m_updater->isBusy(), 5000);
  }
  void expect(int ready, int failed, int nothing)
  {
    QCOMPARE(m_ready->count(), ready);
    QCOMPARE(m_failed->count(), failed);
    QCOMPARE(m_nothing->count(), nothing);
  }

private slots:
  void init()
  {
    for (const QString& file : files())
      QFile::remove(m_folder.filePath(file));
    m_github = new FakeGitHub;
    m_updater = new ReleaseUpdater(QUrl(m_github->address("/latest")), "-setup.exe", "1.0.0", m_folder.path(), m_github);
    m_ready = new QSignalSpy(m_updater, &ReleaseUpdater::ready);
    m_failed = new QSignalSpy(m_updater, &ReleaseUpdater::failed);
    m_nothing = new QSignalSpy(m_updater, &ReleaseUpdater::nothingNew);
  }
  void cleanup()
  {
    delete m_ready;
    delete m_failed;
    delete m_nothing;
    delete m_github;
  }

  void versions_data()
  {
    QTest::addColumn<QString>("offered");
    QTest::addColumn<QString>("current");
    QTest::addColumn<bool>("newer");
    QTest::newRow("newer") << "v1.0.1" << "1.0.0" << true;
    QTest::newRow("same") << "v1.0.0" << "1.0.0" << false;
    QTest::newRow("older") << "0.9.9" << "1.0.0" << false;
    QTest::newRow("ten is more than nine") << "1.10.0" << "1.9.2" << true;
    QTest::newRow("shorter, same") << "1.0" << "1.0.0" << false;
    QTest::newRow("beta after plain") << "1.0.0-beta" << "1.0.0" << false;
    QTest::newRow("plain after beta") << "1.0.0" << "1.0.0-beta" << true;
    QTest::newRow("nonsense") << "latest" << "1.0.0" << false;
    QTest::newRow("empty") << "" << "1.0.0" << false;
  }
  void versions()
  {
    QFETCH(QString, offered);
    QFETCH(QString, current);
    QTEST(ReleaseUpdater::isNewer(offered, current), "newer");
  }

  void loadsNewVersion()
  {
    const QByteArray file = QByteArray(300000, 'p') + "end";
    m_github->release("1.1.0", file);
    QFile(m_folder.filePath("Proteus-0.9.0-setup.exe")).open(QIODevice::WriteOnly);
    check();
    expect(1, 0, 0);
    QCOMPARE(m_ready->first().at(0).toString(), "v1.1.0");
    QCOMPARE(files(), QStringList{ "Proteus-1.1.0-setup.exe" });
    QFile loaded(m_ready->first().at(1).toString());
    QVERIFY(loaded.open(QIODevice::ReadOnly));
    QCOMPARE(loaded.readAll(), file);
    // The second time, the file is already there
    check();
    expect(2, 0, 0);
    QCOMPARE(m_github->asked["/file"], 1);
  }
  void sameVersion() { m_github->release("1.0.0", "x"); check(); expect(0, 0, 1); }
  void noRelease() { check(); expect(0, 0, 1); }
  void nonsense() { m_github->pages["/latest"] = "<html>"; check(); expect(0, 0, 1); }
  void changedFile()
  {
    m_github->release("1.1.0", "good");
    m_github->pages["/file"] = "evil";
    check();
    expect(0, 1, 0);
    QCOMPARE(files(), QStringList());
  }
  void largerFile()
  {
    m_github->release("1.1.0", "good");
    m_github->pages["/file"] = "good and more";
    check();
    expect(0, 1, 0);
    QCOMPARE(files(), QStringList());
  }
  void lostConnection()
  {
    m_github->release("1.1.0", QByteArray(100000, 'p'));
    m_github->cutAfter = 5000;
    check();
    expect(0, 1, 0);
    QCOMPARE(files(), QStringList());
  }
  void damagedFileIsLoadedAgain()
  {
    m_github->release("1.1.0", "good");
    QFile old(m_folder.filePath("Proteus-1.1.0-setup.exe"));
    QVERIFY(old.open(QIODevice::WriteOnly));
    old.write("evil");
    old.close();
    check();
    expect(1, 0, 0);
    QCOMPARE(m_github->asked["/file"], 1);
  }
  void noFingerprint() { m_github->release("1.1.0", "x", { { "digest", QJsonValue() } }); check(); expect(0, 0, 1); }
  void strangeName() { m_github->release("1.1.0", "x", { { "name", "../../evil-setup.exe" } }); check(); expect(0, 0, 1); }
  void otherKindOfAddress() { m_github->release("1.1.0", "x", { { "browser_download_url", "file:///etc/passwd" } }); check(); expect(0, 0, 1); }
  void missingFile() { m_github->release("1.1.0", "x"); m_github->pages.remove("/file"); check(); expect(0, 1, 0); }
  void endsWhileLoading()
  {
    m_github->release("1.1.0", QByteArray(5000000, 'p'));
    m_updater->check();
    QTest::qWait(5);
    delete m_updater;
    QVERIFY(files().filter(".part").isEmpty());
  }
};

QTEST_GUILESS_MAIN(TestUpdate)
#include "test_update.moc"
