import "@tanstack/react-start/server-only";
import { resolve4, resolve6 } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

export class DestinationError extends Error {}
const blocked = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(address, prefix);
}
const globalIPv6 = new BlockList();
globalIPv6.addSubnet("2000::", 3, "ipv6");
for (const [address, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const) {
  blocked.addSubnet(address, prefix, "ipv6");
}

function publicAddress(address: string) {
  const family = isIP(address);
  return family === 4
    ? !blocked.check(address)
    : family === 6 &&
        globalIPv6.check(address, "ipv6") &&
        !blocked.check(address, "ipv6");
}

export async function validateDestination(url: URL, signal: AbortSignal) {
  const host = url.hostname.toLowerCase().replace(/\.$/u, "");
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > 2048 ||
    !host.includes(".") ||
    isIP(host) ||
    /\.(?:localhost|local|internal|test|invalid|example|onion|arpa)$/u.test(
      host,
    )
  ) {
    throw new DestinationError(
      "Only public HTTP and HTTPS page URLs can be opened.",
    );
  }

  const answers = await Promise.allSettled([resolve4(host), resolve6(host)]);
  signal.throwIfAborted();
  const addresses = answers.flatMap((answer) => {
    if (answer.status === "fulfilled") return answer.value;
    const code = (answer.reason as NodeJS.ErrnoException | undefined)?.code;
    if (code === "ENODATA" || code === "ENOTFOUND") return [];
    throw new DestinationError(
      "Iodine couldn’t verify the page’s public address.",
    );
  });
  if (!addresses.length || !addresses.every(publicAddress)) {
    throw new DestinationError(
      "Iodine couldn’t verify the page’s public address.",
    );
  }
}
