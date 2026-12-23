// URL <-> grooveData serialization (Step 2 extraction from groove_utils.js).
// Pure module: it depends only on other pure modules (grooveData, musicMath,
// noteArrays) — no GrooveUtils instance. GrooveUtils delegates its
// getGrooveDataFromUrlString / getUrlStringFromGrooveData methods here, passing
// its instance flags through the parse function's `config` argument.

import { createGrooveData } from './grooveData.js?v=1798038086';
import { parseMeters, metersToString } from './meters.js?v=1798038086';
import { constant_DEFAULT_TEMPO, constant_MAX_MEASURES } from './constants.js?v=1798038086';
import { parseTimeSigString, calc_notes_per_measure, divisionForGrid } from './musicMath.js?v=1798038086';
import {
  noteArraysFromURLData,
  tabLineFromAbcNoteArray,
  GetDefaultStickingsGroove,
  GetDefaultHHGroove,
  GetDefaultSnareGroove,
  GetDefaultKickGroove,
  GetDefaultTomGroove,
} from './noteArrays.js?v=1798038086';

export function getQueryVariableFromString(variable, def_value, my_string) {
  // Tolerate query strings with or without a leading '?'. window.location.search
  // and share URLs include it; some callers (e.g. GrooveDisplay embeds) pass a
  // bare 'Name=value&...' string. Only strip the '?' when it is actually there,
  // otherwise the first parameter name loses its first character.
  var query = my_string.charAt(0) === '?' ? my_string.substring(1) : my_string;
  var vars = query.split('&');
  for (var i = 0; i < vars.length; i++) {
    var pair = vars[i].split('=');
    if (pair[0].toLowerCase() == variable.toLowerCase()) {
      // shared links write "|" as %7C (chat apps cut links at a "|"); older links have a plain "|"
      return pair[1] === undefined ? pair[1] : pair[1].replace(/%7C/gi, '|');
    }
  }
  return def_value;
}

/**
 * Parse an encoded groove URL (query string) into a {@link GrooveData}.
 *
 * @param {string} encodedURLData  The URL / query string to parse.
 * @param {{debugMode?: (boolean|number), grooveDBAuthoring?: boolean, viewMode?: boolean}} [config]
 *   Instance flags to seed the new GrooveData with (passed by GrooveUtils).
 * @returns {import('./grooveData.js?v=1798038086').GrooveData}
 */
export function getGrooveDataFromUrlString(encodedURLData, config = {}) {
  var Stickings_string;
  var HH_string;
  var Snare_string;
  var Kick_string;
  var myGrooveData = createGrooveData(config);
  var i;

  myGrooveData.debugMode = parseInt(
    getQueryVariableFromString('Debug', myGrooveData.debugMode, encodedURLData),
    10
  );

  var timeSigArray = parseTimeSigString(
    getQueryVariableFromString('TimeSig', '4/4', encodedURLData)
  );
  myGrooveData.numBeats = timeSigArray[0];
  myGrooveData.noteValue = timeSigArray[1];

  myGrooveData.timeDivision = parseInt(getQueryVariableFromString('Div', 16, encodedURLData), 10);
  myGrooveData.notesPerMeasure = calc_notes_per_measure(
    myGrooveData.timeDivision,
    myGrooveData.numBeats,
    myGrooveData.noteValue
  );

  myGrooveData.metronomeFrequency = parseInt(
    getQueryVariableFromString('MetronomeFreq', '0', encodedURLData),
    10
  );

  myGrooveData.numberOfMeasures = parseInt(
    getQueryVariableFromString('measures', 1, encodedURLData),
    10
  );
  if (myGrooveData.numberOfMeasures < 1 || isNaN(myGrooveData.numberOfMeasures))
    myGrooveData.numberOfMeasures = 1;
  else if (myGrooveData.numberOfMeasures > constant_MAX_MEASURES)
    myGrooveData.numberOfMeasures = constant_MAX_MEASURES;

  myGrooveData.measureMeters = parseMeters(
    getQueryVariableFromString('Meters', false, encodedURLData),
    getQueryVariableFromString('MeasureBeats', false, encodedURLData),
    myGrooveData.numberOfMeasures,
    myGrooveData.numBeats,
    myGrooveData.noteValue
  );

  // Drumsheet: per-beat grid levels (bars separated by ',', beats by '.')
  myGrooveData.beatGrid = getQueryVariableFromString('Grid', false, encodedURLData) || null;

  // rows that are not in the link get the default groove of the link's own Div
  var defaultNotesPerMeasure = myGrooveData.notesPerMeasure;
  // a Grid= that asks for more than Div= can hold (typed by hand): use a finer Div, the notes scale along
  myGrooveData.timeDivision = divisionForGrid(
    myGrooveData.timeDivision,
    myGrooveData.beatGrid,
    myGrooveData.noteValue
  );
  myGrooveData.notesPerMeasure = calc_notes_per_measure(
    myGrooveData.timeDivision,
    myGrooveData.numBeats,
    myGrooveData.noteValue
  );

  Stickings_string = getQueryVariableFromString('Stickings', false, encodedURLData);
  if (!Stickings_string) {
    Stickings_string = GetDefaultStickingsGroove(
      defaultNotesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue,
      myGrooveData.numberOfMeasures
    );
    myGrooveData.showStickings = false;
  } else {
    myGrooveData.showStickings = true;
  }

  HH_string = getQueryVariableFromString('H', false, encodedURLData);
  if (!HH_string) {
    HH_string = GetDefaultHHGroove(
      defaultNotesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue,
      myGrooveData.numberOfMeasures
    );
  }

  Snare_string = getQueryVariableFromString('S', false, encodedURLData);
  if (!Snare_string) {
    Snare_string = GetDefaultSnareGroove(
      defaultNotesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue,
      myGrooveData.numberOfMeasures
    );
  }

  Kick_string = getQueryVariableFromString('K', false, encodedURLData);
  if (!Kick_string) {
    Kick_string = GetDefaultKickGroove(
      defaultNotesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue,
      myGrooveData.numberOfMeasures
    );
  }

  // Get the Toms
  for (i = 0; i < 4; i++) {
    // toms are named T1, T2, T3, T4
    var Tom_string = getQueryVariableFromString('T' + (i + 1), false, encodedURLData);
    if (!Tom_string) {
      Tom_string = GetDefaultTomGroove(
        defaultNotesPerMeasure,
        myGrooveData.numBeats,
        myGrooveData.noteValue,
        myGrooveData.numberOfMeasures
      );
    } else {
      myGrooveData.showToms = true;
    }

    /// the toms array index starts at zero (0) the first one is T1
    myGrooveData.toms_array[i] = noteArraysFromURLData(
      'T' + (i + 1),
      Tom_string,
      myGrooveData.notesPerMeasure,
      myGrooveData.numberOfMeasures
    );
  }

  myGrooveData.sticking_array = noteArraysFromURLData(
    'Stickings',
    Stickings_string,
    myGrooveData.notesPerMeasure,
    myGrooveData.numberOfMeasures
  );
  myGrooveData.hh_array = noteArraysFromURLData(
    'H',
    HH_string,
    myGrooveData.notesPerMeasure,
    myGrooveData.numberOfMeasures
  );
  myGrooveData.snare_array = noteArraysFromURLData(
    'S',
    Snare_string,
    myGrooveData.notesPerMeasure,
    myGrooveData.numberOfMeasures
  );
  myGrooveData.kick_array = noteArraysFromURLData(
    'K',
    Kick_string,
    myGrooveData.notesPerMeasure,
    myGrooveData.numberOfMeasures
  );

  // Drumsheet: the left kick (second bass drum). Older links have none: an empty row.
  var Kick2_string = getQueryVariableFromString('K2', false, encodedURLData);
  myGrooveData.kick2_array = noteArraysFromURLData(
    'K2',
    Kick2_string ||
      GetDefaultTomGroove(
        defaultNotesPerMeasure,
        myGrooveData.numBeats,
        myGrooveData.noteValue,
        myGrooveData.numberOfMeasures
      ),
    myGrooveData.notesPerMeasure,
    myGrooveData.numberOfMeasures
  );

  myGrooveData.title = getQueryVariableFromString('title', '', encodedURLData);
  myGrooveData.title = decodeURIComponent(myGrooveData.title);
  myGrooveData.title = myGrooveData.title.replace(/\+/g, ' ');

  myGrooveData.author = getQueryVariableFromString('author', '', encodedURLData);
  myGrooveData.author = decodeURIComponent(myGrooveData.author);
  myGrooveData.author = myGrooveData.author.replace(/\+/g, ' ');

  myGrooveData.comments = getQueryVariableFromString('comments', '', encodedURLData);
  myGrooveData.comments = decodeURIComponent(myGrooveData.comments);
  myGrooveData.comments = myGrooveData.comments.replace(/\+/g, ' ');

  myGrooveData.tempo = parseInt(
    getQueryVariableFromString('tempo', constant_DEFAULT_TEMPO, encodedURLData),
    10
  );
  if (isNaN(myGrooveData.tempo) || myGrooveData.tempo < 20 || myGrooveData.tempo > 400)
    myGrooveData.tempo = constant_DEFAULT_TEMPO;

  myGrooveData.swingPercent = parseInt(getQueryVariableFromString('swing', 0, encodedURLData), 10);
  if (
    isNaN(myGrooveData.swingPercent) ||
    myGrooveData.swingPercent < 0 ||
    myGrooveData.swingPercent > 100
  )
    myGrooveData.swingPercent = 0;

  return myGrooveData;
}

/**
 * Serialize a {@link GrooveData} back into an encoded groove URL string.
 *
 * @param {import('./grooveData.js?v=1798038086').GrooveData} myGrooveData  The groove to serialize.
 * @param {string} [url_destination]  Optional base URL to prepend.
 * @returns {string}
 */
export function getUrlStringFromGrooveData(myGrooveData, url_destination) {
  var fullURL = window.location.protocol + '//' + window.location.host + window.location.pathname;

  if (!url_destination) {
    // then assume it is the groove writer display.  Do nothing
  } else if (url_destination == 'display') {
    // asking for the "groove_display" page
    if (fullURL.includes('index.html')) fullURL = fullURL.replace('index.html', 'GrooveEmbed.html');
    else if (fullURL.includes('/gscribe'))
      fullURL = fullURL.replace('/gscribe', '/groove/GrooveEmbed.html');
    else fullURL += 'GrooveEmbed.html';
  } else if (url_destination == 'fullGrooveScribe') {
    // asking for the full GrooveScribe link
    // Ben: open in this app (wherever it is hosted), not the original Groove Scribe
    fullURL = new URL('../', import.meta.url).href;
  }

  fullURL += '?';

  if (myGrooveData.debugMode) fullURL += 'Debug=1&';

  if (myGrooveData.viewMode) fullURL += 'Mode=view&';

  if (myGrooveData.grooveDBAuthoring) fullURL += 'GDB_Author=1&';

  fullURL += 'TimeSig=' + myGrooveData.numBeats + '/' + myGrooveData.noteValue;

  // # of notes
  fullURL += '&Div=' + myGrooveData.timeDivision;

  if (myGrooveData.title !== '') fullURL += '&Title=' + encodeURIComponent(myGrooveData.title);

  if (myGrooveData.author !== '') fullURL += '&Author=' + encodeURIComponent(myGrooveData.author);

  if (myGrooveData.comments !== '')
    fullURL += '&Comments=' + encodeURIComponent(myGrooveData.comments);

  fullURL += '&Tempo=' + myGrooveData.tempo;

  if (myGrooveData.swingPercent > 0) fullURL += '&Swing=' + myGrooveData.swingPercent;

  // # of measures
  fullURL += '&Measures=' + myGrooveData.numberOfMeasures;

  var metersString = metersToString(
    myGrooveData.measureMeters,
    myGrooveData.numBeats,
    myGrooveData.noteValue
  );
  if (metersString) fullURL += '&Meters=' + metersString;

  if (myGrooveData.beatGrid) fullURL += '&Grid=' + myGrooveData.beatGrid;

  // # metronome setting
  if (myGrooveData.metronomeFrequency !== 0) {
    fullURL += '&MetronomeFreq=' + myGrooveData.metronomeFrequency;
  }

  // notes
  var total_notes = myGrooveData.notesPerMeasure * myGrooveData.numberOfMeasures;
  var HH =
    '&H=|' +
    tabLineFromAbcNoteArray(
      'H',
      myGrooveData.hh_array,
      true,
      true,
      total_notes,
      myGrooveData.notesPerMeasure
    );
  var Snare =
    '&S=|' +
    tabLineFromAbcNoteArray(
      'S',
      myGrooveData.snare_array,
      true,
      true,
      total_notes,
      myGrooveData.notesPerMeasure
    );
  var Kick =
    '&K=|' +
    tabLineFromAbcNoteArray(
      'K',
      myGrooveData.kick_array,
      true,
      true,
      total_notes,
      myGrooveData.notesPerMeasure
    );

  fullURL += HH + Snare + Kick;

  // Drumsheet: the left kick only when it has notes, so links without it stay as they were
  if (
    myGrooveData.kick2_array &&
    myGrooveData.kick2_array.some((n) => n !== false && n !== undefined)
  )
    fullURL +=
      '&K2=|' +
      tabLineFromAbcNoteArray(
        'K2',
        myGrooveData.kick2_array,
        true,
        true,
        total_notes,
        myGrooveData.notesPerMeasure
      );

  // only add if we need them.  // they are long and ugly. :)
  if (myGrooveData.showToms) {
    var Tom1 =
      '&T1=|' +
      tabLineFromAbcNoteArray(
        'T1',
        myGrooveData.toms_array[0],
        true,
        true,
        total_notes,
        myGrooveData.notesPerMeasure
      );
    var Tom4 =
      '&T4=|' +
      tabLineFromAbcNoteArray(
        'T4',
        myGrooveData.toms_array[3],
        true,
        true,
        total_notes,
        myGrooveData.notesPerMeasure
      );
    var Tom2 =
      '&T2=|' +
      tabLineFromAbcNoteArray(
        'T2',
        myGrooveData.toms_array[1],
        true,
        true,
        total_notes,
        myGrooveData.notesPerMeasure
      );
    var Tom3 =
      '&T3=|' +
      tabLineFromAbcNoteArray(
        'T3',
        myGrooveData.toms_array[2],
        true,
        true,
        total_notes,
        myGrooveData.notesPerMeasure
      );
    // only add the middle toms when they are used, keeps URLs short and compatible
    var hasNotes = (arr) => arr.some((n) => n !== false && n !== undefined);
    fullURL += Tom1;
    if (hasNotes(myGrooveData.toms_array[1])) fullURL += Tom2;
    if (hasNotes(myGrooveData.toms_array[2])) fullURL += Tom3;
    fullURL += Tom4;
  }

  // only add if we need them.  // they are long and ugly. :)
  if (myGrooveData.showStickings) {
    var Stickings =
      '&Stickings=|' +
      tabLineFromAbcNoteArray(
        'stickings',
        myGrooveData.sticking_array,
        true,
        true,
        total_notes,
        myGrooveData.notesPerMeasure
      );
    fullURL += Stickings;
  }

  return fullURL;
}
