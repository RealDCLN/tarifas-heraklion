// Keep upstream's follow.js: the fork hid the Instagram UI, but upstream's new
// leaderboard notifications (src/game/top.js) use its pure `lull(game)` helper.
export default function resolve({ theirs }) {
  return theirs;
}
