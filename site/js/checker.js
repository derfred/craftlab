// The checker's place in the shell. A stub: what a check measures is decided once the lessons
// exist (design decision 4). A lesson calls ctx.check.run() and shows what comes back;
// the shell records a pass as the lesson being done.
//
// Result: {status: "pass" | "fail" | "unavailable", message, details?}

export function createCheck(lesson, app) {
  return {
    available: false,
    async run() {
      void lesson; void app;
      return { status: "unavailable", message: "Checks aren't built yet: this lesson can't be graded." };
    },
  };
}
