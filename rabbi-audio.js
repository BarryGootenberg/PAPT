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
    Deuteronomy: {
      // Parashat Nitzavim, aliyot 1-3 (29:9-11, 29:12-14, 29:15-28), as the weekday reading.
      '29:9': ['nitzavim-29-9-28.mp3', 7.8, 26.1],
      '29:10': ['nitzavim-29-9-28.mp3', 26.1, 37.0],
      '29:11': ['nitzavim-29-9-28.mp3', 37.0, 53.9],
      '29:12': ['nitzavim-29-9-28.mp3', 55.9, 77.1],
      '29:13': ['nitzavim-29-9-28.mp3', 77.1, 88.6],
      '29:14': ['nitzavim-29-9-28.mp3', 88.6, 109.3],
      '29:15': ['nitzavim-29-9-28.mp3', 112.0, 126.0],
      '29:16': ['nitzavim-29-9-28.mp3', 126.0, 136.7],
      '29:17': ['nitzavim-29-9-28.mp3', 136.7, 166.1],
      '29:18': ['nitzavim-29-9-28.mp3', 166.1, 186.4],
      '29:19': ['nitzavim-29-9-28.mp3', 186.4, 208.2],
      '29:20': ['nitzavim-29-9-28.mp3', 208.2, 220.1],
      '29:21': ['nitzavim-29-9-28.mp3', 220.1, 248.2],
      '29:22': ['nitzavim-29-9-28.mp3', 248.2, 271.5],
      '29:23': ['nitzavim-29-9-28.mp3', 271.5, 283.9],
      '29:24': ['nitzavim-29-9-28.mp3', 283.9, 296.1],
      '29:25': ['nitzavim-29-9-28.mp3', 296.1, 309.2],
      '29:26': ['nitzavim-29-9-28.mp3', 309.2, 317.4],
      '29:27': ['nitzavim-29-9-28.mp3', 317.4, 328.9],
      '29:28': ['nitzavim-29-9-28.mp3', 328.9, 350.1],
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
