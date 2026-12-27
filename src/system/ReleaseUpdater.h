#ifndef RELEASEUPDATER_H
#define RELEASEUPDATER_H

#include <QCryptographicHash>
#include <QFile>
#include <QNetworkAccessManager>
#include <QNetworkReply>
#include <QObject>
#include <QPointer>
#include <QUrl>
#include <optional>

///////////////////////////////////////////////////////////////////////////////////////////////////
// Gets new versions from the releases of a GitHub project: asks which one is the latest, loads its
// file in the background, and only accepts it if size and SHA-256 are the ones GitHub names.
// Everything comes over HTTPS. A project without releases, or one that cannot be reached, is not
// an error: then there simply is no update.
class ReleaseUpdater : public QObject
{
  Q_OBJECT
public:
  struct Release
  {
    QString version;
    QString name;
    QUrl url;
    QByteArray sha256;
    qint64 size = 0;
  };

  // feed: ".../releases/latest" of the GitHub API. ending: of the wanted file, "-setup.exe" for
  // example. folder: where files are kept, and nothing else.
  ReleaseUpdater(const QUrl& feed, const QString& ending, const QString& version, const QString& folder, QObject* parent);
  ~ReleaseUpdater() override;

  void check();
  bool isBusy() const { return !m_reply.isNull(); }

  // "1.10.0" is newer than "1.9.2", "1.0.0" is newer than "1.0.0-beta"
  static bool isNewer(const QString& offered, const QString& current);
  static std::optional<Release> parse(const QByteArray& json, const QString& ending);

Q_SIGNALS:
  void nothingNew();
  void loading(const QString& version, int percent);
  void ready(const QString& version, const QString& file);
  void failed(const QString& reason);

private:
  void answered(QNetworkReply* reply);
  void load(const Release& release);
  void received();
  void loaded();
  void giveUp(const QString& reason);
  bool isComplete(const QString& file, const Release& release) const;
  QNetworkReply* get(const QUrl& url);

  QUrl m_feed;
  QString m_ending;
  QString m_version;
  QString m_folder;
  QNetworkAccessManager m_network;
  QPointer<QNetworkReply> m_reply;
  Release m_release;
  QFile m_file;
  QCryptographicHash m_hash;
  qint64 m_received = 0;
  int m_percent = -1;
};

#endif // RELEASEUPDATER_H
