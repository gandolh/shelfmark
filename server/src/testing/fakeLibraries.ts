import { readFileSync } from "node:fs";
import { Duplex } from "node:stream";
import { CONTEXT, decode, type Tlv } from "../features/lookup/z3950/ber.js";
import type { Connect } from "../features/lookup/z3950/client.js";
import { LIBRARIES, type LibrarySource } from "../features/lookup/libraries.js";

export interface Fixture {
  recorded: string;
  library: LibrarySource;
  syntax: string;
  isbns: string[];
  answers: string[];
}

export const FIXTURE_NAMES = [
  "biblacad-piramida",
  "biblacad-provence-isbn10",
  "bcucluj-piramida",
  "bcucluj-not-found",
  "bcucluj-unimarc-refused",
  "bcutimisoara-paleologu",
] as const;
export type FixtureName = (typeof FIXTURE_NAMES)[number];

export function loadFixture(name: FixtureName): Fixture {
  return JSON.parse(
    readFileSync(new URL(`../features/lookup/z3950/fixtures/${name}.json`, import.meta.url), "utf8"),
  ) as Fixture;
}

export function fixtureAnswers(name: FixtureName): Buffer[] {
  return loadFixture(name).answers.map((answer) => Buffer.from(answer, "base64"));
}

const NO_HITS = Buffer.from("b70c97010098010099010196 01ff".replace(/ /g, ""), "hex");

export interface LibraryCall {
  library: LibrarySource;
  requests: number[];
  isbns: string[];
}

export interface FakeLibraries {
  connect: Connect;
  calls: LibraryCall[];
}

export interface FakeLibrariesOptions {
  silent?: LibrarySource[];
  refused?: LibrarySource[];
  split?: boolean;
}

function terms(tlv: Tlv): string[] {
  if (tlv.cls === CONTEXT && tlv.tag === 45 && !tlv.constructed) return [tlv.value.toString("utf8")];
  return (tlv.children ?? []).flatMap(terms);
}

export function fakeLibraries(names: readonly FixtureName[] = [], options: FakeLibrariesOptions = {}): FakeLibraries {
  const fixtures = names.map(loadFixture);
  const calls: LibraryCall[] = [];
  const libraryAt = (host: string) =>
    (Object.keys(LIBRARIES) as LibrarySource[]).find((library) => LIBRARIES[library].host === host);

  const connect: Connect = (host, port) => {
    const library = libraryAt(host);
    if (!library || port !== LIBRARIES[library].port) throw new Error(`no fake library at ${host}:${port}`);
    const call: LibraryCall = { library, requests: [], isbns: [] };
    calls.push(call);
    const own = fixtures.filter((fixture) => fixture.library === library);
    const init = (own[0] ?? loadFixture("bcucluj-not-found")).answers[0];
    if (init === undefined) throw new Error(`no recorded Init answer for ${library}`);
    let chosen: Fixture | undefined;

    const socket: Duplex = new Duplex({
      read() {},
      write(chunk: Buffer, _encoding, done) {
        done();
        if (options.silent?.includes(library)) return;
        const { tlv } = decode(chunk);
        call.requests.push(tlv.tag);
        let answer: Buffer | undefined;
        if (tlv.tag === 20) answer = Buffer.from(init, "base64");
        if (tlv.tag === 22) {
          call.isbns = terms(tlv);
          chosen = own.find((fixture) => fixture.isbns.join() === call.isbns.join());
          const hits = chosen?.answers[1];
          answer = hits ? Buffer.from(hits, "base64") : NO_HITS;
        }
        if (tlv.tag === 24 && chosen?.answers[2]) answer = Buffer.from(chosen.answers[2], "base64");
        if (!answer) return;
        const reply = answer;
        setImmediate(() => {
          if (socket.destroyed) return;
          if (options.split && reply.length > 4) {
            socket.push(reply.subarray(0, 3));
            setImmediate(() => socket.destroyed || socket.push(reply.subarray(3)));
          } else {
            socket.push(reply);
          }
        });
      },
      final(done) {
        done();
        socket.push(null);
      },
    });

    if (options.refused?.includes(library)) {
      queueMicrotask(() => socket.destroy(Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" })));
    }
    return socket;
  };

  return { connect, calls };
}
