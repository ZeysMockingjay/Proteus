#pragma once

// Loads libmpv only when the player is needed.
//
// libmpv needs about 80 more libraries. Linked the normal way, the system loads and connects all of
// them before the first line of the program runs, which takes a twentieth of a second. With the
// option MPV_IN_BACKGROUND, neither the program nor MpvQt is linked to libmpv. The functions that
// they use are in MpvLibrary.cpp, and each of them loads the library or waits until it is there.
// PlayerComponent::loadLibrary() calls load() in another thread before that.
namespace MpvLibrary
{
#ifdef MPV_IN_BACKGROUND
  void load();
#else
  inline void load() {}
#endif
}
