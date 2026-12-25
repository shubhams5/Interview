import assert from "node:assert/strict";
import { nextLiveAnnouncement } from "./liveAnnounce.ts";

// Does not announce partial tokens mid-sentence
const mid = nextLiveAnnouncement("React hooks let you use", "streaming", 0);
assert.equal(mid.announcement, "");
assert.equal(mid.announcedLength, 0);

// Announces once a full sentence boundary is reached
const s1 = nextLiveAnnouncement(
  "React hooks let you use state in function components. They keep",
  "streaming",
  0
);
assert.equal(s1.announcement, "React hooks let you use state in function components.");
assert.ok(s1.announcedLength > 40);

// Does not re-announce already announced text on the next token
const s1Next = nextLiveAnnouncement(
  "React hooks let you use state in function components. They keep logic",
  "streaming",
  s1.announcedLength
);
assert.equal(s1Next.announcement, "");
assert.equal(s1Next.announcedLength, s1.announcedLength);

// Announces remaining tail on completion
const done = nextLiveAnnouncement(
  "React hooks let you use state in function components. They keep logic reusable.",
  "complete",
  s1.announcedLength
);
assert.equal(done.announcement, "They keep logic reusable.");

// Status transitions without answer text
assert.equal(
  nextLiveAnnouncement("", "searching", 0).announcement,
  "Searching knowledge base."
);
assert.equal(
  nextLiveAnnouncement("", "finalizing", 0).announcement,
  "Finalizing transcript."
);

// Idle clears
assert.deepEqual(nextLiveAnnouncement("", "idle", 25), {
  announcement: "",
  announcedLength: 0,
});

console.log("liveAnnounce.check.ts OK");
