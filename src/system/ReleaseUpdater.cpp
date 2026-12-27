#include "ReleaseUpdater.h"

#include <QDebug>
#include <QDir>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QRegularExpression>
#include <QVersionNumber>

static const qint64 LARGEST = 1024LL * 1024 * 1024;
static const int PATIENCE = 60 * 1000;

///////////////////////////////////////////////////////////////////////////////////////////////////
ReleaseUpdater::ReleaseUpdater(const QUrl& feed, const QString& ending, const QString& version, const QString& folder, QObject* parent)
  : QObject(parent), m_feed(feed), m_ending(ending), m_version(version), m_folder(folder), m_hash(QCryptographicHash::Sha256)
{
}

///////////////////////////////////////////////////////////////////////////////////////////////////
ReleaseUpdater::~ReleaseUpdater()
{
  if (m_reply)
  {
    m_reply->disconnect(this);
    m_reply->abort();
  }
  if (m_file.isOpen())
    m_file.remove();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
bool ReleaseUpdater::isNewer(const QString& offered, const QString& current)
{
  auto split = [](QString text) {
    if (text.startsWith('v'))
      text.remove(0, 1);
    qsizetype rest = 0;
    const QVersionNumber number = QVersionNumber::fromString(text, &rest);
    return std::pair(number.normalized(), text.mid(rest));
  };
  const auto [a, aRest] = split(offered.trimmed());
  const auto [b, bRest] = split(current.trimmed());
  if (a.isNull())
    return false;
  if (a != b)
    return a > b;
  // A version with an addition, such as "-beta", comes before the plain one
  if (aRest.isEmpty() || bRest.isEmpty())
    return aRest.isEmpty() && !bRest.isEmpty();
  return aRest > bRest;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
std::optional<ReleaseUpdater::Release> ReleaseUpdater::parse(const QByteArray& json, const QString& ending)
{
  const QJsonObject release = QJsonDocument::fromJson(json).object();
  if (release["draft"].toBool() || release["prerelease"].toBool())
    return {};

  // Becomes a part of a file name
  static const QRegularExpression safe(QStringLiteral("^[A-Za-z0-9._-]+$"));
  Release found;
  found.version = release["tag_name"].toString();
  if (!safe.match(found.version).hasMatch())
    return {};

  for (const QJsonValue& value : release["assets"].toArray())
  {
    const QJsonObject asset = value.toObject();
    found.name = asset["name"].toString();
    if (!found.name.endsWith(ending) || !safe.match(found.name).hasMatch())
      continue;
    const QString digest = asset["digest"].toString();
    found.url = QUrl(asset["browser_download_url"].toString(), QUrl::StrictMode);
    found.size = asset["size"].toInteger();
    found.sha256 = QByteArray::fromHex(digest.mid(7).toLatin1());
    if (digest.startsWith(QStringLiteral("sha256:")) && found.sha256.size() == 32 && found.url.isValid() && found.size > 0 && found.size < LARGEST)
      return found;
  }
  return {};
}

///////////////////////////////////////////////////////////////////////////////////////////////////
QNetworkReply* ReleaseUpdater::get(const QUrl& url)
{
  QNetworkRequest request(url);
  request.setHeader(QNetworkRequest::UserAgentHeader, "Proteus/" + m_version);
  request.setAttribute(QNetworkRequest::RedirectPolicyAttribute, QNetworkRequest::NoLessSafeRedirectPolicy);
  request.setAttribute(QNetworkRequest::CacheLoadControlAttribute, QNetworkRequest::AlwaysNetwork);
  request.setTransferTimeout(PATIENCE);
  return m_network.get(request);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ReleaseUpdater::check()
{
  if (isBusy())
    return;

  QNetworkReply* reply = get(m_feed);
  m_reply = reply;
  connect(reply, &QNetworkReply::finished, this, [this, reply]() { answered(reply); });
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ReleaseUpdater::answered(QNetworkReply* reply)
{
  m_reply = nullptr;
  reply->deleteLater();

  if (reply->error() != QNetworkReply::NoError)
  {
    qInfo() << "Update: no answer," << reply->error();
    emit nothingNew();
    return;
  }

  const std::optional<Release> release = parse(reply->readAll(), m_ending);
  // The file has to come over a connection that is as safe as the answer
  if (!release || !isNewer(release->version, m_version) || release->url.scheme() != m_feed.scheme())
  {
    emit nothingNew();
    return;
  }
  load(*release);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
bool ReleaseUpdater::isComplete(const QString& path, const Release& release) const
{
  QFile file(path);
  QCryptographicHash hash(QCryptographicHash::Sha256);
  return file.size() == release.size && file.open(QIODevice::ReadOnly) && hash.addData(&file) && hash.result() == release.sha256;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ReleaseUpdater::load(const Release& release)
{
  QDir folder(m_folder);
  folder.mkpath(QStringLiteral("."));

  const QString path = folder.filePath(release.name);
  if (isComplete(path, release))
  {
    emit ready(release.version, path);
    return;
  }

  // Files of earlier updates
  for (const QString& old : folder.entryList({ "*" + m_ending, "*" + m_ending + ".part" }, QDir::Files))
    folder.remove(old);

  m_release = release;
  m_file.setFileName(path + ".part");
  if (!m_file.open(QIODevice::WriteOnly | QIODevice::Truncate))
  {
    emit failed(m_file.errorString());
    return;
  }

  qInfo() << "Update: loading version" << release.version;
  m_hash.reset();
  m_received = 0;
  m_percent = -1;
  QNetworkReply* reply = get(release.url);
  m_reply = reply;
  connect(reply, &QNetworkReply::readyRead, this, &ReleaseUpdater::received);
  connect(reply, &QNetworkReply::finished, this, &ReleaseUpdater::loaded);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ReleaseUpdater::received()
{
  const QByteArray data = m_reply->readAll();
  m_received += data.size();
  if (m_received > m_release.size || m_file.write(data) != data.size())
  {
    giveUp(m_received > m_release.size ? QStringLiteral("The file is larger than announced") : m_file.errorString());
    return;
  }
  m_hash.addData(data);

  const int percent = int(m_received * 100 / m_release.size);
  if (percent != m_percent)
  {
    m_percent = percent;
    emit loading(m_release.version, percent);
  }
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ReleaseUpdater::loaded()
{
  if (m_reply->error() != QNetworkReply::NoError)
  {
    giveUp(m_reply->errorString());
    return;
  }
  received();
  if (!m_reply)
    return;
  if (m_received != m_release.size || m_hash.result() != m_release.sha256)
  {
    giveUp(QStringLiteral("The file is not the one that was announced"));
    return;
  }

  m_reply->deleteLater();
  m_reply = nullptr;
  const QString path = QDir(m_folder).filePath(m_release.name);
  if (!m_file.flush() || !m_file.rename(path))
  {
    giveUp(m_file.errorString());
    return;
  }
  m_file.close();
  qInfo() << "Update: version" << m_release.version << "is ready";
  emit ready(m_release.version, path);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void ReleaseUpdater::giveUp(const QString& reason)
{
  qWarning() << "Update failed:" << reason;
  if (QNetworkReply* reply = m_reply)
  {
    m_reply = nullptr;
    reply->disconnect(this);
    reply->abort();
    reply->deleteLater();
  }
  m_file.close();
  m_file.remove();
  emit failed(reason);
}
