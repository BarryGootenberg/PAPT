// Rabbi Avraham's real recordings, used on the Bar Mitzvah page in place of the computer voice wherever he recorded.
// Only the TIMES are here (which seconds of a file are which verse). The audio itself is private: it lives in the
// family's private data repo and the relay gives it only to a signed-in family member (POST /rabbi, relay/rabbi.js).
// Times found by listening + speech recognition on each verse's first and last words (Dec 17 2026).
(typeof window !== 'undefined' ? window : globalThis).PAPT_RABBI = {
  reader: 'Rabbi Avraham',
  // Torah: book (as in barmitzvah-data.js refs) -> chapter:verse -> [file, start s, end s]
  torah: {
    Leviticus: {
      // Parashat Tzav, aliyah 1. He read it as the weekday reading (6:1-3, 6:4-6, 6:7-11).
      '6:1': ['tzav-6-1-11.mp3', 5.7, 11.8],
      '6:2': ['tzav-6-1-11.mp3', 12.2, 41.6],
      '6:3': ['tzav-6-1-11.mp3', 41.7, 78.1],
      '6:4': ['tzav-6-1-11.mp3', 82.2, 99.4],
      '6:5': ['tzav-6-1-11.mp3', 99.7, 124.6],
      '6:6': ['tzav-6-1-11.mp3', 124.7, 136.5],
      '6:7': ['tzav-6-1-11.mp3', 140.8, 153.2],
      '6:8': ['tzav-6-1-11.mp3', 153.4, 181.9],
      '6:9': ['tzav-6-1-11.mp3', 182.2, 199.1],
      '6:10': ['tzav-6-1-11.mp3', 199.4, 217.6],
      '6:11': ['tzav-6-1-11.mp3', 217.7, 240.0],
    },
  },
  // Lessons that are not a Torah verse.
  lessons: [
    {
      id: 'aliyah-blessings', file: 'aliyah-blessings.mp3', title: 'Blessings for your aliyah',
      parts: [
        { label: 'Before the reading', from: 6.0, to: 42.0 },
        { label: 'After the reading', from: 48.0, to: 68.5 },
        { label: 'The whole lesson', from: 0, to: 68.5 },
      ],
    },
  ],
};
