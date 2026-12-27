// Keeps glibc from ending the app when it looks up a server.
//
// getaddrinfo() sorts the addresses of a server with the help of one UDP socket, which it
// connects to each of them, and disconnects in between. In a sandbox, AppArmor can forbid to
// disconnect (Flatpak and Snap on Ubuntu 26.10, with Linux 7.3.0-23). glibc doesn't expect this:
// if the server has an IPv6 address that can be reached, and an IPv4 address as well, it stops
// the whole process with "getaddrinfo: assertion failed: IN6_IS_ADDR_V4MAPPED".
//
// The app exports its own getaddrinfo(), so Qt, the web engine and ffmpeg use this one too.
// If disconnecting works, it only calls the one of glibc. If not, it asks for IPv6 and IPv4
// separately, because the problem only exists if both are sorted together.
#ifdef __linux__

#include <dlfcn.h>
#include <netdb.h>
#include <sys/socket.h>
#include <unistd.h>

namespace
{
using Lookup = int (*)(const char*, const char*, const addrinfo*, addrinfo**);

bool canDisconnect()
{
  const int fd = socket(AF_INET6, SOCK_DGRAM | SOCK_CLOEXEC, 0);
  if (fd < 0)
    return true;  // no IPv6, so there is nothing to sort
  sockaddr none{};
  none.sa_family = AF_UNSPEC;
  const bool ok = connect(fd, &none, sizeof(none)) == 0;
  close(fd);
  return ok;
}

// Whether there is a route to this address. This doesn't send anything.
bool isReachable(const addrinfo* address)
{
  const int fd = socket(address->ai_family, SOCK_DGRAM | SOCK_CLOEXEC, 0);
  if (fd < 0)
    return false;
  const bool ok = connect(fd, address->ai_addr, address->ai_addrlen) == 0;
  close(fd);
  return ok;
}
}

extern "C" __attribute__((visibility("default")))
int getaddrinfo(const char* node, const char* service, const addrinfo* hints, addrinfo** result)
{
  static const Lookup lookup = reinterpret_cast<Lookup>(dlsym(RTLD_NEXT, "getaddrinfo"));
  static const bool works = canDisconnect();

  if (!lookup)
    return EAI_SYSTEM;
  if (works || (hints && hints->ai_family != AF_UNSPEC))
    return lookup(node, service, hints, result);

  // Without hints, glibc uses these flags
  addrinfo one{};
  one.ai_flags = AI_V4MAPPED | AI_ADDRCONFIG;
  if (hints)
    one = *hints;

  one.ai_flags &= ~(AI_V4MAPPED | AI_ALL);  // they only have a meaning for IPv6 alone
  addrinfo* six = nullptr;
  addrinfo* four = nullptr;
  one.ai_family = AF_INET6;
  const int sixError = lookup(node, service, &one, &six);
  one.ai_family = AF_INET;
  const int fourError = lookup(node, service, &one, &four);

  if (sixError != 0 && fourError != 0)
  {
    // For a temporary problem, the caller may try again
    return sixError == EAI_AGAIN ? sixError : fourError;
  }
  if (sixError != 0 || fourError != 0)
  {
    *result = sixError != 0 ? four : six;
    return 0;
  }

  // IPv6 first if it can be used, as in glibc. freeaddrinfo() frees each part of a list on
  // its own, so two lists can become one.
  addrinfo* first = isReachable(six) || !isReachable(four) ? six : four;
  addrinfo* last = first;
  while (last->ai_next)
    last = last->ai_next;
  last->ai_next = first == six ? four : six;
  *result = first;
  return 0;
}

#endif
