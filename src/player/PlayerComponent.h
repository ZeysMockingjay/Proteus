#ifndef PLAYERCOMPONENT_H
#define PLAYERCOMPONENT_H

#include <QObject>
#include <QtCore/qglobal.h>
#include <QVariant>
#include <QSet>
#include <QQuickWindow>
#include <QTimer>
#include <QElapsedTimer>
#include <QRectF>
#include <QTextStream>

#include <atomic>
#include <functional>
#include <vector>

#include "ComponentManager.h"
#include "QtHelper.h"
#include "SoundWaker.h"

#include <mpv/client.h>

class MpvController;
class AlbumArtProvider;

///////////////////////////////////////////////////////////////////////////////////////////////////
class PlayerComponent : public ComponentBase
{
  Q_OBJECT
  DEFINE_SINGLETON(PlayerComponent);

public:
  const char* componentName() override { return "player"; }
  bool componentExport() override { return true; }
  bool componentInitialize() override;
  void componentPostInitialize() override;

  explicit PlayerComponent(QObject* parent = nullptr);
  ~PlayerComponent() override;

  // Deprecated. Corresponds to stop() + queueMedia().
  Q_INVOKABLE bool load(const QString& url, const QVariantMap& options, const QVariantMap& metadata, const QVariant& audioStream = QVariant(), const QVariant& subtitleStream = QVariant());

  // Opens a film that will probably be played next, and reads its beginning. Nothing of it is
  // shown or heard. If load() gets the same address afterwards, it starts without the wait.
  // An empty address drops the film again.
  Q_INVOKABLE void prepare(const QString& url, const QVariant& startMilliseconds);

  // The player is not needed for the first picture of the window, but takes a while to load. So the
  // window asks for it a little later: loadLibrary() -> libraryLoaded() -> it makes the video item
  // -> videoIsThere()
  Q_INVOKABLE void loadLibrary();
  Q_INVOKABLE void videoIsThere();

  // Append a media item to the internal playlist. If nothing is played yet, the
  // newly appended item will start playing immediately.
  // options:
  //  - startMilliseconds: start playback at this time (in ms)
  //  - autoplay: if false, start playback paused; if true, start normally
  Q_INVOKABLE void queueMedia(const QString& url, const QVariantMap& options, const QVariantMap &metadata, const QVariant& audioStream, const QVariant& subtitleStream);

  // This clears all items queued with queueMedia().
  // It explicitly excludes the currently playing item. The main use of this function
  // is updating the next item that should be played (for the purpose of gapless audio).
  // If you want to wipe everything, use stop().
  Q_INVOKABLE void clearQueue();

  Q_INVOKABLE virtual void seekTo(qint64 ms);

  // While somebody drags the timeline: the film rests and shows the full picture closest to the
  // pointer. One jump at a time, always to the newest place. The web app hears nothing of it.
  // With -1, the film goes back to where it was.
  Q_INVOKABLE void startScrub();
  Q_INVOKABLE void scrubTo(qint64 ms);
  Q_INVOKABLE void endScrub(qint64 ms);

  // Stop playback and clear all queued items.
  Q_INVOKABLE virtual void stop();

  // A full reload of the stream is imminent (stop() + load())
  // Used for not resetting display mode with the next stop() call.
  Q_INVOKABLE virtual void streamSwitch();

  Q_INVOKABLE virtual void pause();
  Q_INVOKABLE virtual void play();

  // A click that starts or stops the film. While the page is busy, it only hears of a click after up
  // to 0.4 seconds. So it tells beforehand where such a click would count: what is under the pointer
  // now, in its own pixels, or nothing. Then the window stops the film by itself, as soon as the
  // button goes down (pressedAt), and nothing more happens when the page asks for it later (pressed).
  Q_INVOKABLE void setPressPlace(double x, double y, double width, double height);
  Q_INVOKABLE void pressed();
  Q_INVOKABLE void pressedAt(double x, double y);

  // OS media integration notifications (called from JavaScript)
  Q_INVOKABLE void notifyShuffleChange(bool enabled);
  Q_INVOKABLE void notifyRepeatChange(const QString& mode);
  Q_INVOKABLE void notifyFullscreenChange(bool isFullscreen);
  Q_INVOKABLE void notifyRateChange(double rate);
  Q_INVOKABLE void notifyQueueChange(bool canNext, bool canPrevious);
  Q_INVOKABLE void notifyPlaybackStop(bool isNavigating);
  Q_INVOKABLE void notifyDurationChange(qint64 durationMs);
  Q_INVOKABLE void notifyPlaybackState(const QString& state);
  Q_INVOKABLE void notifyPosition(qint64 positionMs);
  Q_INVOKABLE void notifySeek(qint64 positionMs);
  Q_INVOKABLE void notifyMetadata(const QVariantMap& metadata);
  Q_INVOKABLE void notifyVolumeChange(double volume);

  // 0-100 volume 0=mute and 100=normal
  // Ignored if no audio output active (e.g. when no file is playing).
  Q_INVOKABLE virtual void setVolume(int volume);
  // Returns 0 if no audio output active.
  Q_INVOKABLE virtual int volume();

  // Ignored if no audio output active.
  Q_INVOKABLE virtual void setMuted(bool muted);
  // Returns 0 if no audio output active.
  Q_INVOKABLE virtual bool muted();

  // Returns a QVariant of the following format:
  // QVariantList                   (list of audio device entries)
  //    QVariantMap                 (an audio device entry)
  //      "name" -> QString         (symbolic name/ID of the device)
  //      "description" -> QString  (human readable description intended for display)
  //
  Q_INVOKABLE virtual QVariant getAudioDeviceList();
  // Uses the "name" from the device list.
  Q_INVOKABLE virtual void setAudioDevice(const QString& name);

  Q_INVOKABLE virtual void setAudioStream(const QVariant& audioStream);
  Q_INVOKABLE virtual void setSubtitleStream(const QVariant& subtitleStream);

  Q_INVOKABLE virtual void setAudioDelay(qint64 milliseconds);
  Q_INVOKABLE virtual void setSubtitleDelay(qint64 milliseconds);

  // If enabled, hide the web view (whether it's OSD or not), and show video
  // only. If no video is running, render a black background only.
  Q_INVOKABLE virtual void setVideoOnlyMode(bool enable);

  Q_INVOKABLE void userCommand(QString command);

  // Set the region in which video should be rendered. This uses Qt pixel
  // coordinates (x=0,y=0 is the top/left corner).
  // If the aspect ratio mismatches, the video will be letterboxed or pillarboxed.
  // The lower/right pixel border is always excluded.
  // setVideoRectangle(-1, -1, -1 , -1) will revert to the default and
  // automatically use the whole window. (Same if the rectangle is 0-sized.)
  Q_INVOKABLE void setVideoRectangle(int x, int y, int w, int h);

  Q_INVOKABLE void setPlaybackRate(int rate);

  // In milliseconds, counted on since mpv was asked for it the last time.
  Q_INVOKABLE qint64 getPosition();
  // Cached from the observed duration property, in milliseconds.
  Q_INVOKABLE qint64 getDuration();

  Q_INVOKABLE QVariantList getWebPlaylist() const;
  Q_INVOKABLE QString getCurrentWebPlaylistItemId() const;
  Q_INVOKABLE void setWebPlaylist(const QVariantList& playlist, const QString& currentItemId);

  // True while the video output is up (stays true while paused).
  bool showsVideo() const { return m_windowVisible; }   // The same without a line in the log
  Q_INVOKABLE bool isVideoWindowVisible() const { qInfo() << m_windowVisible; return m_windowVisible; }

  QRect videoRectangle() { return m_videoRectangle; }

  AlbumArtProvider* albumArtProvider() const { return m_albumArtProvider; }

  void setMpvController(MpvController* controller) {
    if (!m_mpv)
      m_mpv = controller;
  }
  void initializeMpv();

  // mpv has something to tell, and the main thread knows. Set by threads of mpv.
  std::atomic_bool m_eventsWaiting{false};

  virtual void setWindow(QQuickWindow* window);

  QString videoInformation() const;

  static QStringList AudioCodecsAll() { return { "ac3", "dts", "eac3", "dts-hd", "truehd" }; };
  static QStringList AudioCodecsSPDIF() { return { "ac3", "dts" }; };

  enum class State {
    finished,
    canceled,
    error,
    paused,
    playing,
    buffering,
  };

  enum class MediaType {
    Subtitle,
    Audio,
  };

public Q_SLOTS:
  void updateAudioDeviceList();
  void setAudioConfiguration();
  void setSubtitleConfiguration();
  void setVideoConfiguration();
  void setOtherConfiguration();
  void updateAudioConfiguration();
  void updateSubtitleConfiguration();
  void updateVideoConfiguration();
  void updateConfiguration();

private Q_SLOTS:
  void handleMpvEvents();
  void onRestoreDisplay();
  void onRefreshRateChange();
  void updateAudioDevice();

Q_SIGNALS:
  void libraryLoaded();

  // The following signals correspond to the State enum above.
  void playing();                 // playback is progressing (audio playing, pictures are moving)
  void buffering(float percent);  // temporary state during "playing", or during media loading
  void paused();                  // paused (covers all sub-states)
  void finished();                // playback finished successfully
  void canceled();                // playback was stopped (by user/via API)
  void error(const QString& msg); // playback stopped due to external error
  // To be phased out. Raised on finished() and canceled().
  void stopped();                 // playback finished successfully, or was stopped with stop()
  void stateChanged(State newState, State oldState); // all state changes

  // true if the video (or music) is actually playing
  // false if nothing is loaded, playback is paused, during seeking, or media is being loaded
  void videoPlaybackActive(bool active);
  void windowVisible(bool visible);
  // The page has to let the film shine through: from opening a film until the page puts its
  // player away. Between two films in a row, it stays open.
  void filmOpened(bool open);
  // emitted as soon as the duration of the current file is known
  void updateDuration(qint64 milliseconds);
  void playbackRateChanged(double rate);

  // Use getPosition() for the precise cached position
  // when a resolution higher than the update interval is required
  void positionUpdate(quint64);

  void onVideoRecangleChanged();

  void onMpvEvents();

  void onMetaData(const QVariantMap &meta, QUrl baseUrl);

  void webPlaylistChanged(const QVariantList& playlist, const QString& currentItemId);

  // OS media integration signals (for MPRIS, SMTC, etc.)
  void shuffleChanged(bool enabled);
  void repeatChanged(const QString& mode);
  void fullscreenChanged(bool isFullscreen);
  void rateChanged(double rate);
  void queueChanged(bool canNext, bool canPrevious);
  void playbackStopped(bool isNavigating);
  void durationChanged(qint64 durationMs);
  void playbackStateChanged(const QString& state);
  void positionChanged(qint64 positionMs);
  void seekPerformed(qint64 positionMs);
  void metadataChanged(const QVariantMap& metadata);
  void volumeChanged(double volume);

  // Buffered ranges from demuxer-cache-state, as list of {start, end} in ticks
  void bufferedRangesUpdated(const QVariantList& ranges);

private:
  // this is the function actually implemented in the backends. the variantmap contains
  // a few known keys:
  // * subtitleStreamIndex
  // * subtitleStreamIdentifier
  // * audioStreamIndex
  // * audioStreamIdentifier
  // * viewOffset
  //
  void loadWithOptions(const QVariantMap& options);
  void setQtQuickWindow(QQuickWindow* window);
  void updatePlaybackState();
  void handleMpvEvent(mpv_event *event);
  // Add or remove the lavcac3enc filter depending on the current audio codec.
  // The filter must not be used for codecs that are already passed through.
  void updateAc3TranscodingFilter();
  // Potentially switch the display refresh rate, and return true if the refresh rate
  // was actually changed.
  bool switchDisplayFrameRate();
  void checkCurrentAudioDevice(const QSet<QString>& old_devs, const QSet<QString>& new_devs);
  void appendAudioFormat(QTextStream& info, const QString& property) const;
  void updateVideoAspectSettings();
  QVariantList findStreamsForURL(const QString &url);
  void addSubtitles(const QString& url);
  void subtitlesAdded(quint64 request, int error);
  void reselectStream(const QVariant &streamSelection, MediaType target);

  MpvController* m_mpv = nullptr;

  // Clicks that the window has already answered, see pressedAt()
  void togglePause();
  QRectF m_pressPlace;
  int m_answered = 0;
  bool m_toggledTo = false;
  QElapsedTimer m_toggled;

  // The timeline is being dragged, see startScrub()
  void showScrub();
  void keepAhead(int pictures);
  void scrubEnded();
  bool m_scrubs = false;
  bool m_scrubWasPaused = false;
  bool m_scrubSeesPause = false;
  qint64 m_scrubFrom = 0;
  qint64 m_scrubWanted = -1;
  qint64 m_scrubShown = -1;
  QElapsedTimer m_scrubAsked;
  QTimer m_scrubEnd;

  // What was asked for before the player was there
  bool isLater(std::function<void()> work);
  std::vector<std::function<void()>> m_later;
  bool m_libraryAsked = false;
  bool m_usesVideoItem = false;

  State m_state;
  bool m_paused;
  bool m_playbackActive;
  bool m_windowVisible;
  bool m_filmOpen = false;
  void setFilmOpen(bool open);
  bool m_videoPlaybackActive;
  bool m_inPlayback;
  bool m_playbackCanceled;
  QString m_playbackError;
  int m_bufferingPercentage;
  int m_lastBufferingPercentage;
  qint64 m_durationMs;
  qint64 m_positionMs;
  qint64 m_lastPositionUpdateMs;
  // How the position is asked for (see askForPosition)
  QTimer m_positionTimer;
  QElapsedTimer m_positionClock;
  double m_speed = 1;
  bool m_positionAsked = false;
  bool m_positionAskAgain = false;
  // Which parts of the film are loaded: what the page knows, and what it will be told next
  QVariantList m_ranges, m_nextRanges;
  QTimer m_rangesTimer;
  void tellRanges();
  void askForPosition();
  void positionArrived(double seconds);
  qint64 m_playbackAudioDelay;
  QQuickWindow* m_window;
  float m_mediaFrameRate;
  QTimer m_restoreDisplayTimer;
  QTimer m_reloadAudioTimer;
  QTimer m_stopTimer;
  SoundWaker m_sound;
  QElapsedTimer m_pausedSince;
  QSet<QString> m_audioDevices;
  bool m_streamSwitchImminent;
  bool m_doAc3Transcoding;
  bool m_ac3TranscodingActive;
  QStringList m_passthroughCodecs;
  QVariantMap m_serverMediaInfo;
  QVariant m_currentSubtitleStream;
  // Subtitles from a file of their own: the address while they are loaded, and the number of the request
  QString m_subtitlesOnTheWay;
  quint64 m_subtitleRequest = 1ull << 32;
  QVariant m_currentAudioStream;
  QRect m_videoRectangle;

  QVariantList m_webPlaylist;
  QString m_currentWebPlaylistItemId;
  QTimer* m_playlistTimer;
  QVariantList m_queuedItems;

  AlbumArtProvider* m_albumArtProvider;
};

#endif // PLAYERCOMPONENT_H
