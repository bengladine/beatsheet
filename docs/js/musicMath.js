// Time-signature and note-division math (Step 2 extraction). Pure functions
// with no DOM/GrooveUtils dependency — they only call each other. GrooveUtils
// delegates its matching methods here.

export function parseTimeSigString(timeSigString) {
  var split_arr = timeSigString.split('/');

  if (split_arr.length != 2) return [4, 4];

  var timeSigTop = parseInt(split_arr[0], 10);
  var timeSigBottom = parseInt(split_arr[1], 10);

  if (timeSigTop < 1 || timeSigTop > 32) timeSigTop = 4;

  // only valid if 2,4,8, or 16
  if (timeSigBottom != 2 && timeSigBottom != 4 && timeSigBottom != 8 && timeSigBottom != 16)
    timeSigBottom = 4;

  return [timeSigTop, timeSigBottom];
}

export function calc_notes_per_measure(division, time_sig_top, time_sig_bottom) {
  var numNotes = (division / time_sig_bottom) * time_sig_top;

  return numNotes;
}

export function isTripletDivision(division) {
  if (division % 12 === 0)
    // we only support 12 & 24 & 48  1/8th, 1/16, & 1/32 note triplets, and 96 (see fullSizeDivision)
    return true;

  return false;
}

export function isTripletDivisionFromNotesPerMeasure(notesPerMeasure, timeSigTop, timeSigBottom) {
  var division = (notesPerMeasure / timeSigTop) * timeSigBottom;

  return isTripletDivision(division);
}

export function noteGroupingSize(notes_per_measure, timeSigTop, timeSigBottom) {
  var note_grouping;
  var usingTriplets = isTripletDivisionFromNotesPerMeasure(
    notes_per_measure,
    timeSigTop,
    timeSigBottom
  );

  if (usingTriplets) {
    // triplets  ( we only support 2/4 here )
    if (timeSigTop != 2 && timeSigBottom != 4)
      console.log('Triplets are only supported in 2/4 and 4/4 time');
    note_grouping = notes_per_measure / (timeSigTop * (4 / timeSigBottom));
  } else if (timeSigTop == 3) {
    // 3/4, 3/8, 3/16
    // 3 groups
    // not triplets
    note_grouping = notes_per_measure / 3;
  } else if (timeSigTop % 6 == 0 && timeSigBottom % 8 == 0) {
    // 6/8, 12/8
    // 2 groups in 6/8 rather than 3 groups
    // 4 groups in 12/8
    // not triplets
    note_grouping = notes_per_measure / ((2 * timeSigTop) / 6);
  } else {
    // figure it out from the time signature
    // not triplets
    note_grouping = (notes_per_measure / timeSigTop) * (timeSigBottom / 4);
  }
  return note_grouping;
}

// Drumsheet: the division the note arrays are scaled up to for the sheet and the MIDI.
// 32 for straight grooves, 48 for triplets. A groove with both 1/32 notes and triplets or sextuplets
// needs 96: 24 cells per quarter note, so a 1/32 is 3 cells, a sextuplet 4 and a triplet 8.
export function fullSizeDivision(division) {
  if (division == 96) return 96;
  return isTripletDivision(division) ? 48 : 32;
}

// Drumsheet: the coarsest division that holds both a link's Div= and every level in its Grid=
// (e.g. Div=48 with a '32' beat becomes 96). Unchanged when Grid= already fits, or outside x/4.
var GRID_LEVEL_DIVISIONS = { 4: 4, 8: 8, 16: 16, 32: 32, '8t': 12, '16t': 24 };
export function divisionForGrid(division, beatGrid, time_sig_bottom) {
  if (!beatGrid || time_sig_bottom != 4 || !(division > 0) || division % 4 !== 0) return division;
  var gcd = (a, b) => (b ? gcd(b, a % b) : a);
  var out = division;
  beatGrid.split(/[.,]/).forEach(function (level) {
    var d = GRID_LEVEL_DIVISIONS[level];
    if (d) out = (out * d) / gcd(out, d);
  });
  return out <= 96 ? out : division;
}

export function notesPerMeasureInFullSizeArray(is_triplet_division, timeSigTop, timeSigBottom) {
  // a full measure will be defined as 8 * timeSigTop.   (4 = 32, 5 = 40, 6 = 48, etc.)
  // that implies 32nd notes in quarter note beats
  // TODO: should we support triplets here?
  if (is_triplet_division) return 48 * (timeSigTop / timeSigBottom);
  else return 32 * (timeSigTop / timeSigBottom);
}

export function getNoteScaler(notes_per_measure, timeSigTop, timeSigBottom) {
  var scaler;

  if (!timeSigTop || timeSigTop < 1 || timeSigTop > 36) {
    console.log('Error in getNoteScaler, out of range: ' + timeSigTop);
    scaler = 1;
  } else {
    if (isTripletDivisionFromNotesPerMeasure(notes_per_measure, timeSigTop, timeSigBottom))
      scaler = Math.ceil(
        notesPerMeasureInFullSizeArray(true, timeSigTop, timeSigBottom) / notes_per_measure
      );
    else
      scaler = Math.ceil(
        notesPerMeasureInFullSizeArray(false, timeSigTop, timeSigBottom) / notes_per_measure
      );
  }

  return scaler;
}

export function scaleNoteArrayToFullSize(
  note_array,
  num_measures,
  notes_per_measure,
  timeSigTop,
  timeSigBottom
) {
  var scaler = getNoteScaler(notes_per_measure, timeSigTop, timeSigBottom); // fill proportionally
  var retArray = [];
  isTripletDivisionFromNotesPerMeasure(notes_per_measure, timeSigTop, timeSigBottom);
  var i;

  if (scaler == 1) return note_array; // no need to expand

  // preset to false (rest) all entries in the expanded array
  for (i = 0; i < num_measures * notes_per_measure * scaler; i++) retArray[i] = false;

  // sparsely fill in the return array with data from passed in array
  for (i = 0; i < num_measures * notes_per_measure; i++) {
    var ret_array_index = i * scaler;

    retArray[ret_array_index] = note_array[i];
  }

  return retArray;
}
