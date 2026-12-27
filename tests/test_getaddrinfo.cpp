#include <QtTest/QtTest>
#include <arpa/inet.h>
#include <netdb.h>

// Checks that lookups through GetAddrInfo.cpp return the same as those of glibc
class TestGetAddrInfo : public QObject
{
  Q_OBJECT

private slots:
  void testAddresses_data();
  void testAddresses();
  void testUnknownNumericHost();
};

static QStringList addresses(const char* host, int family, int flags, int* error)
{
  addrinfo hints{};
  hints.ai_family = family;
  hints.ai_flags = flags;
  hints.ai_socktype = SOCK_STREAM;
  addrinfo* found = nullptr;
  *error = getaddrinfo(host, "80", &hints, &found);
  QStringList list;
  for (addrinfo* one = found; one; one = one->ai_next)
  {
    char text[INET6_ADDRSTRLEN] = {};
    const void* address = one->ai_family == AF_INET6
      ? static_cast<const void*>(&reinterpret_cast<sockaddr_in6*>(one->ai_addr)->sin6_addr)
      : static_cast<const void*>(&reinterpret_cast<sockaddr_in*>(one->ai_addr)->sin_addr);
    list << inet_ntop(one->ai_family, address, text, sizeof(text));
  }
  if (found)
    freeaddrinfo(found);
  return list;
}

void TestGetAddrInfo::testAddresses_data()
{
  QTest::addColumn<QByteArray>("host");
  QTest::addColumn<int>("family");
  QTest::addColumn<QString>("address");

  QTest::newRow("IPv4, any family") << QByteArray("127.0.0.1") << int(AF_UNSPEC) << "127.0.0.1";
  QTest::newRow("IPv6, any family") << QByteArray("::1") << int(AF_UNSPEC) << "::1";
  QTest::newRow("IPv4 only") << QByteArray("127.0.0.1") << int(AF_INET) << "127.0.0.1";
  QTest::newRow("IPv6 only") << QByteArray("::1") << int(AF_INET6) << "::1";
}

void TestGetAddrInfo::testAddresses()
{
  QFETCH(QByteArray, host);
  QFETCH(int, family);
  QFETCH(QString, address);
  int error = 0;
  QCOMPARE(addresses(host, family, 0, &error), QStringList(address));
  QCOMPARE(error, 0);
}

void TestGetAddrInfo::testUnknownNumericHost()
{
  int error = 0;
  QVERIFY(addresses("not an address", AF_UNSPEC, AI_NUMERICHOST, &error).isEmpty());
  QVERIFY(error != 0);
}

QTEST_APPLESS_MAIN(TestGetAddrInfo)
#include "test_getaddrinfo.moc"
