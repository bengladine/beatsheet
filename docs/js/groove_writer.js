// Javascript for the Groove Scribe HTML application
// Groove Scribe is for drummers and helps create sheet music with an easy to use WYSIWYG groove editor.
//
// Author: Lou Montulli
// Original Creation date: Feb 2015.
//
//  Copyright 2015-2020 Lou Montulli, Mike Johnston
//
//  This file is part of Project Groove Scribe.
//
//  Groove Scribe is free software: you can redistribute it and/or modify
//  it under the terms of the GNU General Public License as published by
//  the Free Software Foundation, either version 2 of the License, or
//  (at your option) any later version.
//
//  Groove Scribe is distributed in the hope that it will be useful,
//  but WITHOUT ANY WARRANTY; without even the implied warranty of
//  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
//  GNU General Public License for more details.
//
//  You should have received a copy of the GNU General Public License
//  along with Groove Scribe.  If not, see <http://www.gnu.org/licenses/>.

// GrooveUtils and the drum-notation / MIDI constants come from groove_utils.js.
// Vendored libraries (Midi, MIDI, Pablo, ShareButton) remain window globals
// provided by the classic <script> tags loaded before this module.
import { addInlineMeter, barFraction, chooseBaseMeter } from './meters.js?v=1798663887';
import { fullSizeDivision } from './musicMath.js?v=1798663887';
import { GrooveUtils } from './groove_utils.js?v=1798663887';
import {
  constant_ABC_HH_Accent,
  constant_ABC_HH_Close,
  constant_ABC_HH_Cow_Bell,
  constant_ABC_HH_Crash,
  constant_ABC_HH_Metronome_Accent,
  constant_ABC_HH_Metronome_Normal,
  constant_ABC_HH_Normal,
  constant_ABC_HH_Open,
  constant_ABC_HH_Ride,
  constant_ABC_HH_Ride_Bell,
  constant_ABC_HH_Stacker,
  constant_ABC_HH_Crash2,
  constant_ABC_KI_Normal,
  constant_ABC_KI_Left,
  constant_ABC_KI_SandK,
  constant_ABC_KI_Splash,
  constant_ABC_SN_Accent,
  constant_ABC_SN_Buzz,
  constant_ABC_SN_Drag,
  constant_ABC_SN_Flam,
  constant_ABC_SN_Ghost,
  constant_ABC_SN_Normal,
  constant_ABC_SN_XStick,
  constant_ABC_SN_Rim,
  constant_ABC_STICK_BOTH,
  constant_ABC_STICK_COUNT,
  constant_ABC_STICK_L,
  constant_ABC_STICK_OFF,
  constant_ABC_STICK_R,
  constant_ABC_T1_Normal,
  constant_ABC_T2_Normal,
  constant_ABC_T3_Normal,
  constant_ABC_T4_Normal,
  constant_OUR_MIDI_HIHAT_ACCENT,
  constant_OUR_MIDI_HIHAT_COW_BELL,
  constant_OUR_MIDI_HIHAT_CRASH,
  constant_OUR_MIDI_HIHAT_FOOT,
  constant_OUR_MIDI_HIHAT_METRONOME_ACCENT,
  constant_OUR_MIDI_HIHAT_METRONOME_NORMAL,
  constant_OUR_MIDI_HIHAT_NORMAL,
  constant_OUR_MIDI_HIHAT_OPEN,
  constant_OUR_MIDI_HIHAT_RIDE,
  constant_OUR_MIDI_HIHAT_RIDE_BELL,
  constant_OUR_MIDI_HIHAT_STACKER,
  constant_OUR_MIDI_HIHAT_CRASH2,
  constant_OUR_MIDI_KICK_NORMAL,
  constant_OUR_MIDI_KICK_LEFT,
  constant_OUR_MIDI_SNARE_ACCENT,
  constant_OUR_MIDI_SNARE_BUZZ,
  constant_OUR_MIDI_SNARE_DRAG,
  constant_OUR_MIDI_SNARE_FLAM,
  constant_OUR_MIDI_SNARE_GHOST,
  constant_OUR_MIDI_SNARE_NORMAL,
  constant_OUR_MIDI_SNARE_XSTICK,
  constant_OUR_MIDI_SNARE_RIM,
  constant_OUR_MIDI_TOM1_NORMAL,
  constant_OUR_MIDI_TOM2_NORMAL,
  constant_OUR_MIDI_TOM3_NORMAL,
  constant_OUR_MIDI_TOM4_NORMAL,
  constant_OUR_MIDI_VELOCITY_NORMAL,
  constant_sticking_right_on_color_rgb,
  constant_sticking_left_on_color_rgb,
  constant_sticking_both_on_color_rgb,
  constant_sticking_count_on_color_rgb,
} from './constants.js?v=1798663887';
import * as _perm from './permutations.js?v=1798663887';
import * as _view from './viewHtml.js?v=1798663887';
import * as _grid from './gridState.js?v=1798663887';
import { clampSheetZoom, fitSheetWidth, windowBarsPerLine } from './sheetFit.js?v=1798663887';

// GrooveWriter class.   The only one in this file.

function GrooveWriter() {
  'use strict';

  var root = this;

  root.myGrooveUtils = new GrooveUtils();

  var class_undo_stack = [];
  var class_redo_stack = [];
  var constant_undo_stack_max_size = 40;

  // public class vars
  var class_number_of_measures = 1;
  // Ben: per-measure beats (mixed meters) and per-beat grid resolution in the editor
  var class_measure_meters = []; // [top, bottom] per measure; missing = base meter
  var class_beat_res = {}; // "measure-beat" -> grid level id ('4','8','16','32','8t','16t')
  var class_play_from = null; // bar index to start playback from (null = start)
  var class_loop_bars = {}; // bar index -> true: only these bars are played (looped)
  var class_play_timeline = []; // [{bar, slots}] of the MIDI that is playing
  var class_from_pass_done = false; // played from the cursor to the end once: now the whole groove repeats
  var class_bar_map_start = []; // per bar: start index in note_mapping_array
  var class_bar_stash = {}; // bar index -> notes cut off by a shorter time signature (restored when it grows again)
  var class_time_division = parseInt(root.myGrooveUtils.getQueryVariableFromURL('Div', '16'), 10); // default to 16ths
  var class_num_beats_per_measure = 4; // TimeSigTop
  var class_note_value_per_measure = 4; // TimeSigBottom
  var class_notes_per_measure = root.myGrooveUtils.calc_notes_per_measure(
    class_time_division,
    class_num_beats_per_measure,
    class_note_value_per_measure
  );
  var class_metronome_auto_speed_up_active = false;
  var class_metronome_count_in_active = false;
  var class_metronome_count_in_is_playing = false;

  // set debugMode immediately so we can use it in index.html
  root.myGrooveUtils.debugMode = parseInt(
    root.myGrooveUtils.getQueryVariableFromURL('Debug', '0'),
    10
  );
  root.myGrooveUtils.grooveDBAuthoring = parseInt(
    root.myGrooveUtils.getQueryVariableFromURL('GDB_Author', '0'),
    10
  );

  // private vars in the scope of the class
  var class_app_title = 'Drumsheet: free online drum notation editor';
  var class_permutation_type = 'none';
  var class_advancedEditIsOn = false;
  var class_measure_for_note_label_click = 0;
  var class_which_index_last_clicked = 0; // which note was last clicked for the context menu

  // local constants (UI colors used only by the note setters; the shared "on"
  // colors the gridState readers also compare against now live in constants.js)
  var constant_note_on_color_hex = '#000000'; // black
  var constant_note_off_color_hex = '#FFF';
  var constant_note_border_color_hex = '#999';
  var constant_hihat_note_off_color_hex = '#CCC';
  var constant_note_hidden_color_rgb = 'transparent';
  var constant_sticking_right_off_color_rgb = 'rgb(204, 204, 204)';
  var constant_sticking_left_off_color_rgb = 'rgb(204, 204, 204)';
  var constant_snare_accent_on_color_hex = '#FFF';

  // functions below

  root.numberOfMeasures = function () {
    return class_number_of_measures;
  };

  root.notesPerMeasure = function () {
    return class_notes_per_measure;
  };

  // is the division a triplet groove?   12, 24, 48 or 96 notes
  function usingTriplets() {
    if (root.myGrooveUtils.isTripletDivision(class_time_division)) return true;

    return false;
  }

  function addOrRemoveKeywordFromClass(tag_class, keyword, addElseRemove) {
    var return_val = true;

    if (tag_class) {
      if (tag_class.className != undefined) {
        if (addElseRemove) {
          if (tag_class.className.indexOf(keyword) < 0) {
            tag_class.className += ' ' + keyword;
          }
        } else {
          tag_class.className = tag_class.className.replace(' ' + keyword, '');
        }
      } else {
        console.log(
          'Warning in addOrRemoveKeywordFromClassName: null className for tag id: ' + tag_class.id
        );
        console.trace();
        return_val = false;
      }
    } else {
      console.log('Warning in addOrRemoveKeywordFromClassName: null tag_class passed in');
      return_val = false;
    }

    return return_val;
  }

  function addOrRemoveKeywordFromClassById(tagId, keyword, addElseRemove) {
    var tag_class = document.getElementById(tagId);

    if (!addOrRemoveKeywordFromClass(tag_class, keyword, addElseRemove))
      console.log('Warning in addOrRemoveKeywordFromClassById bad ID: ' + tagId);
  }

  function selectButton(element) {
    // highlight the new div by adding selected css class
    addOrRemoveKeywordFromClass(element, 'buttonSelected', true);
  }

  function unselectButton(element) {
    // remove selected class if it exists
    addOrRemoveKeywordFromClass(element, 'buttonSelected', false);
  }

  // --- Clickable-grid note state (extracted to gridState.js) -----------------
  // Thin wrappers preserving the in-file API; delegate to the pure DOM readers.
  function is_snare_on(id) {
    return _grid.is_snare_on(id);
  }
  function get_snare_state(id, returnType) {
    return _grid.get_snare_state(id, returnType);
  }
  function is_tom_on(id, tom_num) {
    return _grid.is_tom_on(id, tom_num);
  }
  function get_tom_state(id, tom_num, returnType) {
    return _grid.get_tom_state(id, tom_num, returnType);
  }
  function get_kick_state(id, returnType) {
    return _grid.get_kick_state(id, returnType);
  }
  function get_kick2_state(id, returnType) {
    return _grid.get_kick2_state(id, returnType);
  }
  // Drumsheet: the kick and the hi-hat foot have a row each, but one note between them (o, x or X in links)
  function kick_foot_parts(id) {
    var st = get_kick_state(id, 'URL');
    return { kick: st == 'o' || st == 'X', foot: st == 'x' || st == 'X' };
  }
  function set_kick_parts(id, kick, foot, make_sound) {
    var mode = 'off';
    if (kick && foot) mode = 'kick_and_splash';
    else if (foot) mode = 'splash';
    else if (kick) mode = 'normal';
    set_kick_state(id, mode, make_sound);
  }
  // the kick row's own note on or off; the hi-hat foot stays as it is
  function set_kick_only_state(id, mode, make_sound) {
    var on = mode != 'off';
    set_kick_parts(id, on, kick_foot_parts(id).foot, false);
    if (on && make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_KICK_NORMAL);
  }
  // the hi-hat foot row's own note on or off; the kick stays as it is
  function set_hhfoot_state(id, mode, make_sound) {
    var p = kick_foot_parts(id);
    var on = mode != 'off';
    set_kick_parts(id, p.kick, on, false);
    if (on && make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_FOOT);
  }
  function is_hh_on(id) {
    return _grid.is_hh_on(id);
  }
  function get_hh_state(id, returnType) {
    return _grid.get_hh_state(id, returnType);
  }
  function get_sticking_state(id, returnType) {
    return _grid.get_sticking_state(id, returnType);
  }

  function play_single_note_for_note_setting(note_val) {
    if (MIDI.WebAudio) {
      MIDI.WebAudio.noteOn(9, note_val, constant_OUR_MIDI_VELOCITY_NORMAL, 0);
    } else if (MIDI.AudioTag) {
      MIDI.AudioTag.noteOn(9, note_val, constant_OUR_MIDI_VELOCITY_NORMAL, 0);
    }
  }

  // returns the ABC notation for the snare state
  // false = off
  //
  //  c == Snare Normal</li>
  //  !accent!c == Snare Accent</li>
  //  _c == Ghost Note    shows an x with a circle around it.   Needs improvement
  //  ^c == xstick   shows an x

  // returns the ABC notation for the Tom state
  // false = off
  // "x" = normal tom

  // set the tom note on with type
  function set_tom_state(id, tom_num, mode, make_sound) {
    // turn stuff on conditionally
    switch (mode) {
      case 'off':
        document.getElementById('tom_circle' + tom_num + '-' + id).style.backgroundColor =
          constant_note_off_color_hex;
        document.getElementById('tom_circle' + tom_num + '-' + id).style.borderColor =
          constant_note_border_color_hex;
        break;
      case 'normal':
        document.getElementById('tom_circle' + tom_num + '-' + id).style.backgroundColor =
          constant_note_on_color_hex;
        document.getElementById('tom_circle' + tom_num + '-' + id).style.borderColor =
          constant_note_border_color_hex;
        if (make_sound)
          switch (tom_num) {
            case 1:
              play_single_note_for_note_setting(constant_OUR_MIDI_TOM1_NORMAL);
              break;
            case 2:
              play_single_note_for_note_setting(constant_OUR_MIDI_TOM2_NORMAL);
              break;
            case 3:
              play_single_note_for_note_setting(constant_OUR_MIDI_TOM3_NORMAL);
              break;
            case 4:
              play_single_note_for_note_setting(constant_OUR_MIDI_TOM4_NORMAL);
              break;
            default:
              console.log('bad switch in set_tom_state. bad tom num:' + tom_num);
              break;
          }
        break;
      default:
        console.log('bad switch in set_tom_state');
        break;
    }
  }

  // silly helpers, but needed for argument compatibility with the other set states
  function set_tom1_state(id, mode, make_sound) {
    set_tom_state(id, 1, mode, make_sound);
  }

  function set_tom2_state(id, mode, make_sound) {
    set_tom_state(id, 2, mode, make_sound);
  }

  function set_tom3_state(id, mode, make_sound) {
    set_tom_state(id, 3, mode, make_sound);
  }

  function set_tom4_state(id, mode, make_sound) {
    set_tom_state(id, 4, mode, make_sound);
  }

  // is the any kick note on for this note in the measure?

  // returns the ABC notation for the kick state
  // false = off
  // "F" = normal kick
  // "^d," = splash
  // "F^d,"  = kick & splash

  // set the kick note on with type
  function set_kick_state(id, mode, make_sound) {
    // hide everything optional
    document.getElementById('kick_circle' + id).style.backgroundColor =
      constant_note_hidden_color_rgb;
    document.getElementById('kick_splash' + id).style.color = constant_note_hidden_color_rgb;

    // turn stuff on conditionally
    switch (mode) {
      case 'off':
        document.getElementById('kick_circle' + id).style.backgroundColor =
          constant_note_off_color_hex;
        document.getElementById('kick_circle' + id).style.borderColor =
          constant_note_border_color_hex;
        break;
      case 'normal':
        document.getElementById('kick_circle' + id).style.backgroundColor =
          constant_note_on_color_hex;
        document.getElementById('kick_circle' + id).style.borderColor =
          constant_note_border_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_KICK_NORMAL);
        break;
      case 'splash':
        // Drumsheet: the hi-hat foot has its own row; the kick's cell shows an empty kick
        document.getElementById('kick_splash' + id).style.color = constant_note_on_color_hex;
        document.getElementById('kick_circle' + id).style.backgroundColor =
          constant_note_off_color_hex;
        document.getElementById('kick_circle' + id).style.borderColor =
          constant_note_border_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_FOOT);
        break;
      case 'kick_and_splash':
        document.getElementById('kick_circle' + id).style.backgroundColor =
          constant_note_on_color_hex;
        document.getElementById('kick_splash' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_FOOT);
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_KICK_NORMAL);
        break;
      default:
        console.log('bad switch in set_kick_state');
        break;
    }
  }

  // Drumsheet: the left kick (second bass drum)
  function set_kick2_state(id, mode, make_sound) {
    var circle = document.getElementById('kick2_circle' + id);
    if (!circle) return;
    var on = mode != 'off';
    circle.style.backgroundColor = on ? constant_note_on_color_hex : constant_note_off_color_hex;
    circle.style.borderColor = constant_note_border_color_hex;
    if (on && make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_KICK_LEFT);
  }

  function set_snare_state(id, mode, make_sound) {
    // hide everything optional
    document.getElementById('snare_circle' + id).style.backgroundColor =
      constant_note_hidden_color_rgb;
    document.getElementById('snare_circle' + id).style.borderColor = constant_note_hidden_color_rgb;
    document.getElementById('snare_ghost' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('snare_accent' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('snare_xstick' + id).style.color = constant_note_hidden_color_rgb;
    var rimEl = document.getElementById('snare_rim' + id);
    if (rimEl) rimEl.style.color = constant_note_hidden_color_rgb;
    document.getElementById('snare_buzz' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('snare_flam' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('snare_drag' + id).style.color = constant_note_hidden_color_rgb;

    // turn stuff on conditionally
    switch (mode) {
      case 'off':
        document.getElementById('snare_circle' + id).style.backgroundColor =
          constant_note_off_color_hex;
        document.getElementById('snare_circle' + id).style.borderColor =
          constant_note_border_color_hex;
        break;
      case 'normal':
        document.getElementById('snare_circle' + id).style.backgroundColor =
          constant_note_on_color_hex;
        document.getElementById('snare_circle' + id).style.borderColor =
          constant_note_border_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_NORMAL);
        break;
      case 'flam':
        document.getElementById('snare_flam' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_FLAM);
        break;
      case 'drag':
        document.getElementById('snare_drag' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_DRAG);
        break;
      case 'ghost':
        document.getElementById('snare_ghost' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_GHOST);
        break;
      case 'accent':
        document.getElementById('snare_circle' + id).style.backgroundColor =
          constant_note_on_color_hex;
        document.getElementById('snare_circle' + id).style.borderColor =
          constant_note_border_color_hex;
        document.getElementById('snare_accent' + id).style.color =
          constant_snare_accent_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_ACCENT);
        break;
      case 'xstick':
        document.getElementById('snare_xstick' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_XSTICK);
        break;
      case 'rim':
        document.getElementById('snare_rim' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_RIM);
        break;
      case 'buzz':
        document.getElementById('snare_buzz' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_SNARE_BUZZ);
        break;
      default:
        console.log('bad switch in set_snare_state');
        break;
    }
  }

  // returns the ABC notation for the HH state
  // false = off
  // see the top constants for mappings

  // TODO: refactor this using a lookup table of constants
  function set_hh_state(id, mode, make_sound) {
    // hide everything optional
    document.getElementById('hh_cross' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_ride' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_ride_bell' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_cow_bell' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_crash' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_stacker' + id).style.color = constant_note_hidden_color_rgb;
    if (document.getElementById('hh_crashtwo' + id))
      document.getElementById('hh_crashtwo' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_metronome_normal' + id).style.color =
      constant_note_hidden_color_rgb;
    document.getElementById('hh_metronome_accent' + id).style.color =
      constant_note_hidden_color_rgb;
    document.getElementById('hh_open' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_close' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('hh_accent' + id).style.color = constant_note_hidden_color_rgb;

    // turn stuff on conditionally
    switch (mode) {
      case 'off':
        document.getElementById('hh_cross' + id).style.color = constant_hihat_note_off_color_hex;
        break;
      case 'normal':
        document.getElementById('hh_cross' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_NORMAL);
        break;
      case 'ride':
        document.getElementById('hh_ride' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_RIDE);
        break;
      case 'ride_bell':
        document.getElementById('hh_ride_bell' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_RIDE_BELL);
        break;
      case 'cow_bell':
        document.getElementById('hh_cow_bell' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_COW_BELL);
        break;
      case 'crash':
        document.getElementById('hh_crash' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_CRASH);
        break;
      case 'crash2':
        document.getElementById('hh_crashtwo' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_CRASH2);
        break;
      case 'stacker':
        document.getElementById('hh_stacker' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_STACKER);
        break;
      case 'metronome_normal':
        document.getElementById('hh_metronome_normal' + id).style.color =
          constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_METRONOME_NORMAL);
        break;
      case 'metronome_accent':
        document.getElementById('hh_metronome_accent' + id).style.color =
          constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_METRONOME_ACCENT);
        break;
      case 'open':
        document.getElementById('hh_cross' + id).style.color = constant_note_on_color_hex;
        document.getElementById('hh_open' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_OPEN);
        break;
      case 'close':
        document.getElementById('hh_cross' + id).style.color = constant_note_on_color_hex;
        document.getElementById('hh_close' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_NORMAL);
        break;
      case 'accent':
        document.getElementById('hh_cross' + id).style.color = constant_note_on_color_hex;
        document.getElementById('hh_accent' + id).style.color = constant_note_on_color_hex;
        if (make_sound) play_single_note_for_note_setting(constant_OUR_MIDI_HIHAT_ACCENT);
        break;
      default:
        console.log('bad switch in set_hh_state');
        break;
    }
  }

  function set_sticking_state(id, new_state, make_sound) {
    // turn both off
    document.getElementById('sticking_right' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('sticking_left' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('sticking_both' + id).style.color = constant_note_hidden_color_rgb;
    document.getElementById('sticking_count' + id).style.color = constant_note_hidden_color_rgb;

    switch (new_state) {
      case 'off':
        // show them all greyed out.
        document.getElementById('sticking_right' + id).style.color =
          constant_sticking_right_off_color_rgb;
        document.getElementById('sticking_left' + id).style.color =
          constant_sticking_left_off_color_rgb;
        break;
      case 'right':
        document.getElementById('sticking_right' + id).style.color =
          constant_sticking_right_on_color_rgb;
        break;
      case 'left':
        document.getElementById('sticking_left' + id).style.color =
          constant_sticking_left_on_color_rgb;
        break;
      case 'both':
        document.getElementById('sticking_both' + id).style.color =
          constant_sticking_both_on_color_rgb;
        break;
      case 'count':
        var count_state = root.myGrooveUtils.figure_out_sticking_count_for_index(
          id,
          class_notes_per_measure,
          class_time_division,
          class_note_value_per_measure
        );

        document.getElementById('sticking_count' + id).style.color =
          constant_sticking_count_on_color_rgb;
        document.getElementById('sticking_count' + id).innerHTML = '' + count_state;
        break;

      default:
        console.log('Bad state in set_sticking_state: ' + new_state);
        break;
    }
  }

  function sticking_rotate_state(id) {
    var new_state = false;
    var sticking_state = get_sticking_state(id, 'ABC');

    // figure out the next state
    // we could get fancy here and default down strokes to R and upstrokes to L
    // for now we will rotate through (Off, R, L, BOTH) in order
    if (sticking_state == constant_ABC_STICK_OFF) {
      new_state = 'right';
    } else if (sticking_state == constant_ABC_STICK_R) {
      new_state = 'left';
    } else if (sticking_state == constant_ABC_STICK_L) {
      new_state = 'both';
    } else if (sticking_state == constant_ABC_STICK_BOTH) {
      new_state = 'count';
    } else {
      new_state = 'off';
    }

    set_sticking_state(id, new_state, true);
  }

  // highlight the note, this is used to play along with the midi track
  // only one note for each instrument can be highlighted at a time
  // Also unhighlight other instruments if their index is not equal to the passed in index
  // this means that only notes falling on the current beat will be highlighted.
  var class_cur_hh_highlight_id = false;
  var class_cur_tom1_highlight_id = false;
  var class_cur_tom2_highlight_id = false;
  var class_cur_tom3_highlight_id = false;
  var class_cur_tom4_highlight_id = false;
  var class_cur_snare_highlight_id = false;
  var class_cur_kick_highlight_id = false;

  var class_cur_all_notes_highlight_id = false;

  function hilight_all_notes_on_same_beat(instrument, id) {
    id = Math.floor(id);
    if (id < 0 || id >= class_notes_per_measure * class_number_of_measures) return;

    // Ben: with a per-beat grid many cells are hidden; light up the nearest visible cell
    // at or before this position (within the same bar) instead of an invisible one.
    var barStart = id - (id % class_notes_per_measure);
    var snap = id;
    while (snap > barStart) {
      var cell = document.getElementById('bg-highlight' + snap);
      if (!cell || cell.style.display != 'none') break;
      snap--;
    }
    id = snap;

    if (class_cur_all_notes_highlight_id === id) return; // already highligted

    if (class_cur_all_notes_highlight_id !== false) {
      // turn off old highlighting
      var bg_ele = document.getElementById('bg-highlight' + class_cur_all_notes_highlight_id);
      if (bg_ele) {
        bg_ele.style.background = 'transparent';
      }
    }

    // turn this one on;
    class_cur_all_notes_highlight_id = id;
    phonePlayhead(id);
    document.getElementById('bg-highlight' + class_cur_all_notes_highlight_id).style.background =
      'rgba(50, 126, 173, 0.2)';
  }

  function hilight_note(instrument, percent_complete) {
    if (percent_complete < 0) {
      clear_all_highlights('clear');
      return;
    }

    // Ben: follow the bars that are actually playing (mixed meters, loops, play-from)
    if (class_permutation_type == 'none' && class_play_timeline.length) {
      var pos = timelinePosition(percent_complete);
      if (pos) {
        followPlayingBar(pos.bar);
        hilight_all_notes_on_same_beat(
          instrument,
          pos.bar * class_notes_per_measure +
            Math.floor((pos.slot * class_notes_per_measure) / fullSlotsPerMeasure())
        );
        return;
      }
    }

    // if we are in a permutation, hightlight each measure as it goes
    if (class_permutation_type != 'none')
      percent_complete = (percent_complete * get_numberOfActivePermutationSections()) % 1.0;

    var note_id_in_32 = Math.floor(
      percent_complete *
        root.myGrooveUtils.calc_notes_per_measure(
          fullSizeDivision(class_time_division),
          class_num_beats_per_measure,
          class_note_value_per_measure
        ) *
        class_number_of_measures
    );
    var real_note_id =
      note_id_in_32 /
      root.myGrooveUtils.getNoteScaler(
        class_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure
      );

    //hilight_individual_note(instrument, id);
    hilight_all_notes_on_same_beat(instrument, real_note_id);
  }

  function clear_all_highlights(instrument) {
    class_followed_bar = -1;
    phonePlayhead(-1);
    // now turn off  notes if necessary;
    if (class_cur_hh_highlight_id !== false) {
      document.getElementById('hi-hat' + class_cur_hh_highlight_id).style.borderColor =
        'transparent';
      class_cur_hh_highlight_id = false;
    }
    if (class_cur_tom1_highlight_id !== false) {
      document.getElementById('tom1-' + class_cur_tom1_highlight_id).style.borderColor =
        'transparent';
      class_cur_tom1_highlight_id = false;
    }
    if (class_cur_tom2_highlight_id !== false) {
      document.getElementById('tom2-' + class_cur_tom2_highlight_id).style.borderColor =
        'transparent';
      class_cur_tom2_highlight_id = false;
    }
    if (class_cur_tom3_highlight_id !== false) {
      document.getElementById('tom3-' + class_cur_tom3_highlight_id).style.borderColor =
        'transparent';
      class_cur_tom3_highlight_id = false;
    }
    if (class_cur_tom4_highlight_id !== false) {
      document.getElementById('tom4-' + class_cur_tom4_highlight_id).style.borderColor =
        'transparent';
      class_cur_tom4_highlight_id = false;
    }
    if (class_cur_snare_highlight_id !== false) {
      document.getElementById('snare' + class_cur_snare_highlight_id).style.borderColor =
        'transparent';
      class_cur_snare_highlight_id = false;
    }
    if (class_cur_kick_highlight_id !== false) {
      document.getElementById('kick' + class_cur_kick_highlight_id).style.borderColor =
        'transparent';
      class_cur_kick_highlight_id = false;
    }

    if (class_cur_all_notes_highlight_id !== false) {
      // turn off old highlighting
      var bg_ele = document.getElementById('bg-highlight' + class_cur_all_notes_highlight_id);
      if (bg_ele) {
        bg_ele.style.background = 'transparent';
      }
      class_cur_all_notes_highlight_id = false;
    }
  }

  function getTagPosition(tag) {
    var xVal = 0,
      yVal = 0;
    while (tag) {
      xVal += tag.offsetLeft - tag.scrollLeft + tag.clientLeft;
      yVal += tag.offsetTop - tag.scrollTop + tag.clientTop;
      tag = tag.offsetParent;
    }
    return {
      x: xVal,
      y: yVal,
    };
  }

  // called every time the tempo changes, which can be a lot of times due to the range slider
  // update the main URL with the tempo, but only do it every third of a second at the most
  var global_tempoChangeCallbackTimeout = null;
  root.tempoChangeCallback = function (newTempo) {
    // if there is a timeout running clear it
    if (global_tempoChangeCallbackTimeout != null)
      window.clearTimeout(global_tempoChangeCallbackTimeout);

    // set a new timeout
    global_tempoChangeCallbackTimeout = window.setTimeout(function () {
      global_tempoChangeCallbackTimeout = null;
      // update the Main URL to show the new tempo
      root.updateCurrentURL();
    }, 300);
  };

  root.setMetronomeButton = function (metronomeInterval) {
    var id = '';
    switch (metronomeInterval) {
      case 4:
        id = 'metronome4ths';
        break;
      case 8:
        id = 'metronome8ths';
        break;
      case 16:
        id = 'metronome16ths';
        break;
      case 12:
        id = 'metronomeTrip';
        break;
      case 24:
        id = 'metronomeSext';
        break;
      case 0:
      /* falls through */
      default:
        id = 'metronomeOff';
        if (root.myGrooveUtils.getMetronomeSolo()) {
          // turn off solo if we are turning off the metronome
          root.metronomeOptionsMenuPopupClick('Solo');
        }
        break;
    }

    // clear other buttons
    var myElements = document.querySelectorAll('.metronomeButton');
    for (var i = 0; i < myElements.length; i++) {
      var thisButton = myElements[i];
      // remove active status
      unselectButton(thisButton);
    }

    selectButton(document.getElementById(id));

    root.myGrooveUtils.midiNoteHasChanged(); // pretty likely the case
  };

  root.class_metronome_frequency = 0;
  root.getMetronomeFrequency = function () {
    return root.class_metronome_frequency;
  };

  root.setMetronomeFrequency = function (newFrequency) {
    var changed = root.class_metronome_frequency != newFrequency;
    root.class_metronome_frequency = newFrequency;
    root.setMetronomeButton(newFrequency);
    // Ben: rebuild the MIDI so the change is heard right away (it used to wait for some other edit)
    if (changed && root.myGrooveUtils) {
      root.myGrooveUtils.midiNoteHasChanged();
      if (root.myGrooveUtils.isPlaying && root.myGrooveUtils.isPlaying()) {
        root.myGrooveUtils.stopMIDI_playback();
        root.myGrooveUtils.startMIDI_playback();
      }
    }

    // update the current URL so that reloads and history traversal and link shares and bookmarks work correctly
    root.updateCurrentURL();
  };

  // the user has clicked on the metronome options button
  root.metronomeOptionsAnchorClick = function (event) {
    var contextMenu = document.getElementById('metronomeOptionsContextMenu');
    if (contextMenu) {
      var anchorPoint = document.getElementById('metronomeOptionsAnchor');

      if (anchorPoint) {
        var anchorPos = getTagPosition(anchorPoint);
        contextMenu.style.top = anchorPos.y + anchorPoint.offsetHeight + 'px';
        contextMenu.style.left = anchorPos.x + anchorPoint.offsetWidth - 150 + 'px';
      }

      root.myGrooveUtils.showContextMenu(contextMenu);
    }
  };

  // the user has clicked on the permutation menu
  root.permutationAnchorClick = function (event) {
    if (class_num_beats_per_measure != 4 || class_note_value_per_measure != 4) return; // permutations disabled except in 4/4 time

    var contextMenu = document.getElementById('permutationContextMenu');
    if (contextMenu) {
      var anchorPoint = document.getElementById('permutationAnchor');

      if (anchorPoint) {
        var anchorPos = getTagPosition(anchorPoint);
        contextMenu.style.top = anchorPos.y + anchorPoint.offsetHeight + 'px';
        contextMenu.style.left = anchorPos.x + anchorPoint.offsetWidth - 150 + 'px';
      }
      root.myGrooveUtils.showContextMenu(contextMenu);
    }
  };

  // the user has clicked on the grooves menu
  root.groovesAnchorClick = function (event) {
    var contextMenu = document.getElementById('grooveListWrapper');
    if (contextMenu) {
      var anchorPoint = document.getElementById('groovesAnchor');

      if (anchorPoint) {
        var anchorPos = getTagPosition(anchorPoint);
        contextMenu.style.top = anchorPos.y + anchorPoint.offsetHeight + 'px';
        contextMenu.style.left = anchorPos.x + anchorPoint.offsetWidth - 283 + 'px';
      }
      root.myGrooveUtils.showContextMenu(contextMenu);
    }
  };

  // the user has clicked on the help menu
  root.helpAnchorClick = function (event) {
    var contextMenu = document.getElementById('helpContextMenu');
    if (contextMenu) {
      var anchorPoint = document.getElementById('helpAnchor');

      if (anchorPoint) {
        var anchorPos = getTagPosition(anchorPoint);
        contextMenu.style.top = anchorPos.y + anchorPoint.offsetHeight + 'px';
        contextMenu.style.left = anchorPos.x + anchorPoint.offsetWidth - 150 + 'px';
      }
      root.myGrooveUtils.showContextMenu(contextMenu);
    }
  };

  // the user has clicked on the stickings menu (at bottom)
  var class_stickings_menu_was_open = false;
  document.addEventListener(
    'pointerdown',
    function (e) {
      if (e.target.closest && e.target.closest('#stickingsButton')) {
        var mnu = document.getElementById('stickingsContextMenu');
        class_stickings_menu_was_open = !!mnu && mnu.style.display == 'block';
      }
    },
    true
  );
  root.stickingsAnchorClick = function (event) {
    var contextMenu = document.getElementById('stickingsContextMenu');
    if (contextMenu && class_stickings_menu_was_open) {
      // second click on STICKINGS closes the menu again
      class_stickings_menu_was_open = false;
      root.myGrooveUtils.hideContextMenu(contextMenu);
      return;
    }
    if (contextMenu) {
      var anchorPoint = document.getElementById('stickingsButton');

      if (anchorPoint) {
        if (!event) event = window.event;
        if (event.clientX || event.clientY) {
          contextMenu.style.top = event.clientY - 100 + 'px';
          contextMenu.style.left = event.clientX - 150 + 'px';
        }
      }
      root.myGrooveUtils.showContextMenu(contextMenu);
    }
  };

  // the user has clicked on the download menu (at bottom)
  root.DownloadAnchorClick = function (event) {
    var contextMenu = document.getElementById('downloadContextMenu');
    if (contextMenu) {
      var anchorPoint = document.getElementById('downloadButton');

      if (anchorPoint) {
        if (!event) event = window.event;
        if (event.clientX || event.clientY) {
          contextMenu.style.top = event.clientY - 150 + 'px';
          contextMenu.style.left = event.clientX - 150 + 'px';
        }
      }
      root.myGrooveUtils.showContextMenu(contextMenu);
    }
  };

  // figure out if the metronome options menu should be selected and change the UI
  root.metronomeOptionsMenuSetSelectedState = function () {
    if (
      root.myGrooveUtils.getMetronomeSolo() ||
      class_metronome_auto_speed_up_active ||
      root.myGrooveUtils.getMetronomeOffsetClickStart() != '1'
    ) {
      // make menu look active
      addOrRemoveKeywordFromClassById('metronomeOptionsAnchor', 'selected', true);
    } else {
      // inactive
      addOrRemoveKeywordFromClassById('metronomeOptionsAnchor', 'selected', false);
    }
  };

  root.metronomeOptionsMenuPopupClick = function (option_type) {
    switch (option_type) {
      case 'Solo':
        var current = root.myGrooveUtils.getMetronomeSolo();
        if (!current) {
          root.myGrooveUtils.setMetronomeSolo(true);
          addOrRemoveKeywordFromClassById('metronomeOptionsContextMenuSolo', 'menuChecked', true);
          if (root.getMetronomeFrequency() === 0) root.setMetronomeFrequency(4);
        } else {
          root.myGrooveUtils.setMetronomeSolo(false);
          addOrRemoveKeywordFromClassById('metronomeOptionsContextMenuSolo', 'menuChecked', false);
        }
        root.myGrooveUtils.midiNoteHasChanged(); // if playing need to refresh
        break;

      case 'SpeedUp':
        if (class_metronome_auto_speed_up_active) {
          // just turn it off if it is on, don't show the configurator
          class_metronome_auto_speed_up_active = false;
          addOrRemoveKeywordFromClassById(
            'metronomeOptionsContextMenuSpeedUp',
            'menuChecked',
            false
          );
        } else {
          class_metronome_auto_speed_up_active = true;
          addOrRemoveKeywordFromClassById(
            'metronomeOptionsContextMenuSpeedUp',
            'menuChecked',
            true
          );
          root.show_MetronomeAutoSpeedupConfiguration();
        }
        break;

      case 'CountIn':
        if (class_metronome_count_in_active) {
          // just turn it off if it is on, don't show the configurator
          class_metronome_count_in_active = false;
          addOrRemoveKeywordFromClassById(
            'metronomeOptionsContextMenuCountIn',
            'menuChecked',
            false
          );
          root.myGrooveUtils.setMetronomeCountIn(false);
        } else {
          class_metronome_count_in_active = true;
          addOrRemoveKeywordFromClassById(
            'metronomeOptionsContextMenuCountIn',
            'menuChecked',
            true
          );
          root.myGrooveUtils.setMetronomeCountIn(true);
        }
        break;

      case 'OffTheOne':
        // bring up the next menu to be clicked
        var contextMenu;

        if (usingTriplets())
          contextMenu = document.getElementById(
            'metronomeOptionsOffsetClickForTripletsContextMenu'
          );
        else contextMenu = document.getElementById('metronomeOptionsOffsetClickContextMenu');
        if (contextMenu) {
          var anchorPoint = document.getElementById('metronomeOptionsContextMenuOffTheOne');

          if (anchorPoint) {
            var anchorPos = getTagPosition(anchorPoint);
            contextMenu.style.top = anchorPos.y + anchorPoint.offsetHeight + 'px';
            contextMenu.style.left = anchorPos.x + anchorPoint.offsetWidth - 150 + 'px';
          }
          root.myGrooveUtils.showContextMenu(contextMenu);
        }
        break;

      case 'Dropper':
        break;

      default:
        console.log('bad case in metronomeOptionsMenuPopupClick()');
        break;
    }

    root.metronomeOptionsMenuSetSelectedState();
  };

  root.metronomeOptionsMenuOffsetClickPopupClick = function (option_type) {
    root.myGrooveUtils.setMetronomeOffsetClickStart(option_type);

    // clear other and select
    var myElements = document.querySelectorAll('.metronomeOptionsOffsetClickContextMenuItem');
    for (var i = 0; i < myElements.length; i++) {
      var thisItem = myElements[i];
      // remove active status
      addOrRemoveKeywordFromClass(thisItem, 'menuChecked', false);
    }

    // turn on the new one selected
    addOrRemoveKeywordFromClassById(
      'metronomeOptionsOffsetClickContextMenuOnThe' + option_type,
      'menuChecked',
      true
    );

    if (option_type != '1') {
      // 1 is the default state
      // add a check to the menu
      addOrRemoveKeywordFromClassById('metronomeOptionsContextMenuOffTheOne', 'menuChecked', true);
    } else {
      addOrRemoveKeywordFromClassById('metronomeOptionsContextMenuOffTheOne', 'menuChecked', false);
    }

    root.myGrooveUtils.midiNoteHasChanged();
    root.metronomeOptionsMenuSetSelectedState();
  };

  root.resetMetronomeOptionsMenuOffsetClick = function () {
    // call with the default option
    root.metronomeOptionsMenuOffsetClickPopupClick('1');
  };

  function setupPermutationMenu() {
    if (class_num_beats_per_measure == 4 && class_note_value_per_measure == 4 && class_time_division != 96) {
      addOrRemoveKeywordFromClassById('permutationAnchor', 'enabled', true);
    } else {
      // permutations disabled except in 4/4 time, and with 1/32 and triplets together (they have no patterns for it)
      addOrRemoveKeywordFromClassById('permutationAnchor', 'enabled', false);
      root.permutationPopupClick('none'); // make sure permutation is off
    }
  }

  root.permutationPopupClick = function (perm_type) {
    if (class_permutation_type == perm_type) return;
    if (perm_type != 'none' && class_time_division == 96) {
      alert('Permutations do not work in a groove with both 1/32 notes and triplets or sextuplets.');
      return;
    }

    class_permutation_type = perm_type;

    switch (perm_type) {
      case 'kick_16ths':
        showHideCSS_ClassVisibility('.kick-container', true, false); // hide it
        showHideCSS_ClassVisibility('.snare-container', true, true); // show it
        while (class_number_of_measures > 1) {
          root.closeMeasureButtonClick(2);
        }
        selectButton(document.getElementById('permutationAnchor'));
        document.getElementById('PermutationOptions').innerHTML = root.HTMLforPermutationOptions();
        document.getElementById('PermutationOptions').className += ' displayed';
        break;

      case 'snare_16ths':
        showHideCSS_ClassVisibility('.kick-container', true, true); // show it
        showHideCSS_ClassVisibility('.snare-container', true, false); // hide it
        while (class_number_of_measures > 1) {
          root.closeMeasureButtonClick(2);
        }
        selectButton(document.getElementById('permutationAnchor'));
        document.getElementById('PermutationOptions').innerHTML = root.HTMLforPermutationOptions();
        document.getElementById('PermutationOptions').className += ' displayed';
        break;

      case 'none':
      /* falls through */
      default:
        showHideCSS_ClassVisibility('.kick-container', true, true); // show it
        showHideCSS_ClassVisibility('.snare-container', true, true); // show it
        class_permutation_type = 'none';

        unselectButton(document.getElementById('permutationAnchor'));
        document.getElementById('PermutationOptions').innerHTML = root.HTMLforPermutationOptions();
        addOrRemoveKeywordFromClassById('PermutationOptions', 'displayed', false);
        break;
    }

    updateSheetMusic();
    var pvUpdate = /** @type {any} */ (window).benPhoneViewUpdate;
    if (pvUpdate) pvUpdate(); // a permutation needs the classic editor
  };

  root.muteInstrument = function (instrument, measure, muteElseUnmute) {
    // find unmuteHHButton1  or unmuteSnareButton2
    var buttonName = 'unmute' + instrument + 'Button' + measure;
    var button = document.getElementById(buttonName);
    if (muteElseUnmute) button.style.display = 'inline-block';
    else button.style.display = 'none';

    root.myGrooveUtils.midiNoteHasChanged();
  };

  function isInstrumentMuted(instrument, measure) {
    // find unmuteHHButton1  or unmuteSnareButton2
    var buttonName = 'unmute' + instrument + 'Button' + measure;
    var button = document.getElementById(buttonName);
    if (button && button.style.display == 'inline-block') return true;
    else return false;
  }

  root.helpMenuPopupClick = function (help_type) {
    switch (help_type) {
      // Drumsheet: in a dialog over the editor, like the other menus (was a new tab)
      case 'help':
        pageDialog('./gscribe_help.html', 'Help');
        break;

      case 'about':
        pageDialog('./gscribe_about.html', 'About');
        break;

      case 'undo':
        root.undoCommand();
        break;

      case 'redo':
        root.redoCommand();
        break;

      default:
        console.log('bad case in helpMenuPopupClick()');
        break;
    }
  };

  function pageDialog(src, title) {
    var old = document.getElementById('benPageDialog');
    if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'benPageDialog';
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', title);
    d.innerHTML =
      '<div class="ben-page-card"><div class="ben-page-head"><b>' + title + '</b>' +
      '<a href="' + src + '" target="_blank" rel="noopener" title="Open in a new tab" aria-label="Open in a new tab"><i class="fa fa-external-link"></i></a>' +
      '<button type="button" aria-label="Close">&times;</button></div><iframe src="' + src + '" title="' + title + '"></iframe></div>';
    var close = function () {
      d.remove();
      document.removeEventListener('keydown', esc, true);
    };
    var esc = function (e) {
      if (e.key === 'Escape') close();
    };
    d.querySelector('button').onclick = close;
    d.addEventListener('click', function (e) {
      if (e.target === d) close();
    });
    document.addEventListener('keydown', esc, true);
    document.body.appendChild(d);
  }

  // user has clicked on the advanced edit button
  this.toggleAdvancedEdit = function () {
    if (class_advancedEditIsOn) {
      // turn it off
      class_advancedEditIsOn = false;
      unselectButton(document.getElementById('advancedEditAnchor'));
    } else {
      class_advancedEditIsOn = true;
      selectButton(document.getElementById('advancedEditAnchor'));
    }
  };

  // context menu for labels
  root.noteLabelClick = function (event, instrument, measure) {
    var contextMenu = false;

    // store this in a global, there can only ever be one context menu open at a time.
    // Yes, I agree this sucks
    class_measure_for_note_label_click = measure;

    switch (instrument) {
      case 'stickings':
        contextMenu = document.getElementById('stickingsLabelContextMenu');
        break;
      case 'hh':
        contextMenu = document.getElementById('hhLabelContextMenu');
        break;
      case 'tom1':
        contextMenu = document.getElementById('tom1LabelContextMenu');
        break;
      case 'tom2':
        contextMenu = document.getElementById('tom2LabelContextMenu');
        break;
      case 'tom3':
        contextMenu = document.getElementById('tom3LabelContextMenu');
        break;
      case 'tom4':
        contextMenu = document.getElementById('tom4LabelContextMenu');
        break;
      case 'snare':
        contextMenu = document.getElementById('snareLabelContextMenu');
        renderSnareTapRow(); // the "Tap adds" choice at the top shows the current setting
        break;
      case 'kick':
        contextMenu = document.getElementById('kickLabelContextMenu');
        break;
      case 'kick2':
        contextMenu = document.getElementById('kick2LabelContextMenu');
        break;
      case 'hhfoot':
        contextMenu = document.getElementById('hhfootLabelContextMenu');
        break;
      default:
        console.log('bad case in noteLabelClick: ' + instrument);
        break;
    }

    if (contextMenu) {
      if (!event) event = window.event;
      if (event.clientX || event.clientY) {
        contextMenu.style.top = event.clientY - 30 + 'px';
        contextMenu.style.left = event.clientX - 35 + 'px';
      }
      root.myGrooveUtils.showContextMenu(contextMenu);
    }

    return false;
  };

  function benNoteIsOn(instrument, id) {
    switch (instrument) {
      case 'hh':
        return get_hh_state(id, 'ABC') !== false;
      case 'snare':
        return get_snare_state(id, 'ABC') !== false;
      case 'kick':
        return get_kick_state(id, 'ABC') !== false;
      case 'kick2':
        return get_kick2_state(id, 'ABC') !== false;
      case 'hhfoot':
        return kick_foot_parts(id).foot;
      case 'tom1':
      case 'tom2':
      case 'tom3':
      case 'tom4':
        return get_tom_state(id, parseInt(instrument.slice(3), 10), 'ABC') !== false;
    }
    return false;
  }

  root.noteLabelPopupClick = function (instrument, action) {
    var setFunction = false;

    switch (instrument) {
      case 'stickings':
        setFunction = set_sticking_state;
        break;
      case 'hh':
        setFunction = set_hh_state;
        break;
      case 'tom1':
        setFunction = set_tom1_state;
        break;
      case 'tom2':
        setFunction = set_tom2_state;
        break;
      case 'tom3':
        setFunction = set_tom3_state;
        break;
      case 'tom4':
        setFunction = set_tom4_state;
        break;
      case 'snare':
        setFunction = set_snare_state;
        break;
      case 'kick':
        setFunction = set_kick_state;
        break;
      case 'kick2':
        setFunction = set_kick2_state;
        break;
      case 'hhfoot':
        setFunction = set_hhfoot_state;
        break;
      default:
        console.log('bad case in noteLabelPopupClick');
        return false;
    }

    if (instrument == 'stickings' && action == 'reverse_all') {
      root.stickingsReverseRL();
      return false;
    }
    if (action == 'mute') {
      root.muteInstrument(instrument, class_measure_for_note_label_click, true);
      return false;
    }
    if (instrument == 'hh' && action.indexOf('fill_') === 0) {
      fillHiHatBar(class_measure_for_note_label_click - 1, action);
      class_measure_for_note_label_click = 0;
      return false;
    }

    // start at the first note of the measure we want to effect.   Only fill in the
    // notes for that measure
    // the last boolean in the setFunction should only be true on the first call (plays a sound)
    var startIndex = class_notes_per_measure * (class_measure_for_note_label_click - 1);
    for (var i = startIndex; i - startIndex < class_notes_per_measure; i++) {
      if (action == 'all_off') {
        (instrument == 'kick' ? set_kick_only_state : setFunction)(i, 'off', i == startIndex);
      } else if (instrument == 'stickings') {
        switch (action) {
          case 'all_right':
            set_sticking_state(i, 'right', i == startIndex);
            break;
          case 'all_left':
            set_sticking_state(i, 'left', i == startIndex);
            break;
          case 'alternate':
            set_sticking_state(i, i % 2 === 0 ? 'right' : 'left', i == startIndex);
            break;
          case 'all_count':
            set_sticking_state(i, 'count', i == startIndex);
            break;
          case 'reverse':
            reverseSticking(i);
            break;
          default:
            console.log('Bad sticking case in noteLabelPopupClick');
            break;
        }
      } else if (instrument == 'hh' && action == 'downbeats') {
        set_hh_state(i, i % 2 === 0 ? 'normal' : 'off', i == startIndex);
      } else if (instrument == 'hh' && action == 'upbeats') {
        set_hh_state(i, i % 2 === 0 ? 'off' : 'normal', i == startIndex + 1);
      } else if (instrument == 'snare' && action == 'all_on') {
        set_snare_state(i, 'accent', i == startIndex);
      } else if (instrument == 'snare' && action == 'all_on_normal') {
        set_snare_state(i, 'normal', i == startIndex);
      } else if (instrument == 'snare' && action == 'all_on_ghost') {
        set_snare_state(i, 'ghost', i == startIndex);
      } else if (instrument == 'kick' && action == 'all_on') {
        set_kick_only_state(i, 'normal', i == startIndex);
      } else if ((instrument == 'kick' || instrument == 'hhfoot') && action == 'hh_foot_nums_on') {
        var num_notes_per_count = class_time_division / class_note_value_per_measure;
        var cur_state = get_kick_state(i, 'ABC');
        var kick_is_on = false;
        if (cur_state == constant_ABC_KI_SandK || cur_state == constant_ABC_KI_Normal)
          kick_is_on = true;
        set_kick_state(
          i,
          i % num_notes_per_count === 0
            ? kick_is_on
              ? 'kick_and_splash'
              : 'splash'
            : kick_is_on
              ? 'normal'
              : 'off',
          i == startIndex
        );
      } else if ((instrument == 'kick' || instrument == 'hhfoot') && action == 'hh_foot_ands_on') {
        num_notes_per_count = class_time_division / class_note_value_per_measure;
        cur_state = get_kick_state(i, 'ABC');
        kick_is_on = false;
        if (cur_state == constant_ABC_KI_SandK || cur_state == constant_ABC_KI_Normal)
          kick_is_on = true;

        set_kick_state(
          i,
          i % num_notes_per_count === num_notes_per_count / 2
            ? kick_is_on
              ? 'kick_and_splash'
              : 'splash'
            : kick_is_on
              ? 'normal'
              : 'off',
          i == startIndex + num_notes_per_count / 2
        );
      } else if (action.indexOf('convert_') === 0) {
        // Ben: change every note that is on into another kind (e.g. all accents -> normal)
        if (benNoteIsOn(instrument, i)) setFunction(i, action.slice(8), false);
      } else if (action == 'all_on') {
        setFunction(i, 'normal', i == startIndex);
      } else if (action == 'cancel') {
        continue; // do nothing.
      } else {
        console.log('Bad IF case in noteLabelPopupClick');
      }
    }

    // Ben: never leave notes in cells the per-beat grid hides (they would play but not show)
    var cellPrefix = { stickings: 'sticking', hh: 'hi-hat', tom1: 'tom1-', tom2: 'tom2-', tom3: 'tom3-', tom4: 'tom4-', snare: 'snare', kick: 'kick', kick2: 'kickleft', hhfoot: 'hhfoot' }[instrument];
    for (var h = startIndex; h - startIndex < class_notes_per_measure; h++) {
      var cellEl = document.getElementById(cellPrefix + h);
      if (cellEl && cellEl.style.display == 'none') setFunction(h, 'off', false);
    }

    class_measure_for_note_label_click = 0; // reset

    updateSheetMusic();

    return false;
  };

  // returns true on error!
  // returns false if working.  (this is because of the onContextMenu handler
  root.noteRightClick = function (event, type, id) {
    class_which_index_last_clicked = id;
    var contextMenu;

    switch (type) {
      case 'sticking':
        contextMenu = document.getElementById('stickingContextMenu');
        break;
      case 'hh':
        contextMenu = document.getElementById('hhContextMenu');
        break;
      case 'tom1':
        contextMenu = document.getElementById('tom1ContextMenu');
        break;
      case 'tom2':
        contextMenu = document.getElementById('tom2ContextMenu');
        break;
      case 'tom3':
        contextMenu = document.getElementById('tom3ContextMenu');
        break;
      case 'tom4':
        contextMenu = document.getElementById('tom4ContextMenu');
        break;
      case 'snare':
        contextMenu = document.getElementById('snareContextMenu');
        break;
      case 'kick':
      case 'hhfoot':
        contextMenu = document.getElementById('kickContextMenu');
        break;
      case 'kick2':
        contextMenu = document.getElementById('kick2ContextMenu');
        break;
      default:
        console.log('Bad case in handleNotePopup');
        break;
    }

    if (contextMenu) {
      if (!event) event = window.event;
      if (event.clientX || event.clientY) {
        contextMenu.style.top = event.clientY - 30 + 'px';
        contextMenu.style.left = event.clientX - 75 + 'px';
      }
      root.myGrooveUtils.showContextMenu(contextMenu);
    } else {
      return true; //error
    }

    return false;
  };

  root.noteLeftClick = function (event, type, id) {
    // use a popup if advanced edit is on
    if (class_advancedEditIsOn === true) {
      root.noteRightClick(event, type, id);
    } else {
      // this is a non advanced edit left click
      switch (type) {
        case 'hh':
          set_hh_state(id, is_hh_on(id) ? 'off' : 'normal', true);
          break;
        case 'snare':
          // Drumsheet: a tapped snare is what the "Tap adds" setting in the snare menu says
          // (normal by default; Groove Scribe always used an accent)
          set_snare_state(id, is_snare_on(id) ? 'off' : snareTapMode(), true);
          break;
        case 'tom1':
          set_tom_state(id, 1, is_tom_on(id, 1) ? 'off' : 'normal', true);
          break;
        case 'tom2':
          set_tom_state(id, 2, is_tom_on(id, 2) ? 'off' : 'normal', true);
          break;
        case 'tom3':
          set_tom_state(id, 3, is_tom_on(id, 3) ? 'off' : 'normal', true);
          break;
        case 'tom4':
          set_tom_state(id, 4, is_tom_on(id, 4) ? 'off' : 'normal', true);
          break;
        case 'kick':
          // Drumsheet: the kick only; a hi-hat foot on the same spot stays
          set_kick_only_state(id, kick_foot_parts(id).kick ? 'off' : 'normal', true);
          break;
        case 'kick2':
          set_kick2_state(id, get_kick2_state(id, 'ABC') ? 'off' : 'normal', true);
          break;
        case 'hhfoot':
          set_hhfoot_state(id, kick_foot_parts(id).foot ? 'off' : 'normal', true);
          break;
        case 'sticking':
          sticking_rotate_state(id);
          break;
        default:
          console.log('Bad case in noteLeftClick: ' + type);
          break;
      }

      scheduleSheetMusic(); // the tapped cell shows first, then the sheet follows
      noteTypesTip();
    }
  };

  // Drumsheet: once, after the first note you add: where the other kinds of notes are
  function noteTypesTip() {
    try {
      if (localStorage.getItem('benTipNotes')) return;
      localStorage.setItem('benTipNotes', '1');
    } catch (e) {
      return;
    }
    var touch = window.matchMedia('(hover: none)').matches;
    var t = document.createElement('div');
    t.id = 'benTip';
    t.setAttribute('role', 'status');
    t.innerHTML =
      '<span><b>Tip:</b> ' + (touch ? 'hold' : 'right-click') + ' a note for an accent, ghost note, flam, cross-stick, rim… ' +
      (touch ? 'Hold' : 'Right-click') + ' the word <b>Snare</b> to choose what a ' + (touch ? 'tap' : 'click') + ' adds.</span>' +
      '<button type="button" aria-label="Close">&times;</button>';
    t.querySelector('button').onclick = function () {
      t.remove();
    };
    document.body.appendChild(t);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () {
        t.remove();
      }, 400);
    }, 12000);
  }

  root.notePopupClick = function (type, new_setting) {
    var id = class_which_index_last_clicked;

    switch (type) {
      case 'sticking':
        set_sticking_state(id, new_setting, true);
        break;
      case 'hh':
        set_hh_state(id, new_setting, true);
        break;
      case 'tom1':
        set_tom1_state(id, new_setting, true);
        break;
      case 'tom2':
        set_tom2_state(id, new_setting, true);
        break;
      case 'tom3':
        set_tom3_state(id, new_setting, true);
        break;
      case 'tom4':
        set_tom4_state(id, new_setting, true);
        break;
      case 'snare':
        set_snare_state(id, new_setting, true);
        break;
      case 'kick':
        set_kick_state(id, new_setting, true);
        break;
      case 'kick2':
        set_kick2_state(id, new_setting, true);
        break;
      default:
        console.log('Bad case in contextMenuClick');
        break;
    }

    updateSheetMusic();
  };

  // called when we initially mouseOver a note.
  // We can use it to sense left or right mouse or ctrl events
  // Drumsheet: Ctrl is a brush. The cell it starts on decides what it does: start on a note and
  // the brush wipes notes, start on an empty cell and it adds them. Alt always wipes.
  // The stroke starts when Ctrl goes down (on the cell under the mouse) or, if Ctrl was already
  // held, on the first cell the mouse enters; it ends when Ctrl is let go.
  var class_ctrl_brush = null; // null (no stroke yet), 'on' or 'off'
  var class_hover_cell = null; // { instrument, id, el } of the cell under the mouse

  function noteBrushApply(instrument, id, action) {
    if (action == 'on' && noteCellIsOn(instrument, id)) return; // keep accents, ghosts, open hats…
    switch (instrument) {
      case 'hh':
        set_hh_state(id, action == 'off' ? 'off' : 'normal', true);
        break;
      case 'snare':
        set_snare_state(id, action == 'off' ? 'off' : snareTapMode(), true);
        break;
      case 'kick':
        set_kick_only_state(id, action == 'off' ? 'off' : 'normal', true);
        break;
      case 'kick2':
        set_kick2_state(id, action == 'off' ? 'off' : 'normal', true);
        break;
      case 'hhfoot':
        set_hhfoot_state(id, action == 'off' ? 'off' : 'normal', true);
        break;
      case 'tom1':
      case 'tom2':
      case 'tom3':
      case 'tom4':
        set_tom_state(id, parseInt(instrument.slice(3), 10), action == 'off' ? 'off' : 'normal', true);
        break;
      case 'sticking':
        set_sticking_state(id, action == 'off' ? 'off' : 'right', true);
        break;
      default:
        console.log('Bad case in noteBrushApply');
        return;
    }
    updateSheetMusic();
  }

  function noteCellIsOn(instrument, id) {
    if (instrument == 'sticking') return get_sticking_state(id, 'URL') !== '-';
    return benNoteIsOn(instrument, id);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Control' || e.repeat) return;
    class_ctrl_brush = null;
    var h = class_hover_cell;
    if (h && h.el && h.el.isConnected && h.el.matches(':hover')) {
      class_ctrl_brush = noteCellIsOn(h.instrument, h.id) ? 'off' : 'on';
      noteBrushApply(h.instrument, h.id, class_ctrl_brush);
    }
  });
  document.addEventListener('keyup', function (e) {
    if (e.key === 'Control') class_ctrl_brush = null;
  });
  window.addEventListener('blur', function () {
    class_ctrl_brush = null;
  });

  root.noteOnMouseEnter = function (event, instrument, id) {
    class_hover_cell = { instrument: instrument, id: id, el: event.currentTarget || event.target };
    var action = false;

    if (event.ctrlKey) {
      if (class_ctrl_brush === null) class_ctrl_brush = noteCellIsOn(instrument, id) ? 'off' : 'on';
      action = class_ctrl_brush;
    } else {
      class_ctrl_brush = null; // Ctrl was let go outside the window
    }
    if (event.altKey) action = 'off';

    if (action) noteBrushApply(instrument, id, action);

    return false;
  };

  // --- Permutation engine (extracted to permutations.js) ---------------------
  // Thin wrappers preserving the original in-file API: they inject the current
  // usingTriplets() flag and delegate to the pure module functions.
  function get_permutation_pre_ABC(section, showTitle) {
    return _perm.get_permutation_pre_ABC(section, showTitle);
  }
  function get_permutation_post_ABC(section, isLast) {
    return _perm.get_permutation_post_ABC(section, usingTriplets(), isLast);
  }
  function get_kick16th_permutation_array(section) {
    return _perm.get_kick16th_permutation_array(section, usingTriplets());
  }
  function get_kick16th_permutation_array_minus_some(section) {
    return _perm.get_kick16th_permutation_array_minus_some(section, usingTriplets());
  }
  function get_snare_permutation_array(section) {
    return _perm.get_snare_permutation_array(section, usingTriplets());
  }
  function get_snare_accent_permutation_array(section) {
    return _perm.get_snare_accent_permutation_array(section, usingTriplets());
  }
  function get_snare_accent_with_diddle_permutation_array(section) {
    return _perm.get_snare_accent_with_diddle_permutation_array(section, usingTriplets());
  }
  function get_numSectionsFor_permutation_array() {
    return _perm.get_numSectionsFor_permutation_array();
  }

  // 16th note permutation array expressed in 32nd notes
  // some kicks are excluded at the beginning of the measure to make the groupings
  // easier to play through continuously

  // 16th note permutation array expressed in 32nd notes
  // all kicks are included, including the ones that start the measure

  // 48th note triplet kick permutation

  // create a new instance of an array with all the values prefilled with false
  // the array size is 32nd notes for the current time signature
  // 4/4 would be 32 notes
  // 5/4 would be 40 notes
  // 2/4 would be 16 notes
  // 4/2 would be 32 notes
  function get_empty_note_array_in_32nds() {
    var notes_per_4_beats = fullSizeDivision(class_time_division);
    var num_notes =
      (class_num_beats_per_measure * notes_per_4_beats) / class_note_value_per_measure;

    return _grid.get_empty_note_array(num_notes);
  }

  // snare permutation

  // Snare permutation, with Accented permutation.   Snare hits every 16th note, accent moves

  // Snare permutation, with Accented and diddled permutation.   Accented notes are singles, non accents are diddled

  // use the Permutation options to figure out if we should display a particular section
  function shouldDisplayPermutationForSection(sectionNum) {
    var ret_val = false;

    switch (sectionNum) {
      case 0:
        if (
          document.getElementById('PermuationOptionsOstinato').checked &&
          (!document.getElementById('PermuationOptionsOstinato_sub1') ||
            document.getElementById('PermuationOptionsOstinato_sub1').checked)
        )
          ret_val = true;
        break;
      case 1:
        if (
          document.getElementById('PermuationOptionsSingles').checked &&
          document.getElementById('PermuationOptionsSingles_sub1').checked
        )
          ret_val = true;
        break;
      case 2:
        if (
          document.getElementById('PermuationOptionsSingles').checked &&
          document.getElementById('PermuationOptionsSingles_sub2').checked
        )
          ret_val = true;
        break;
      case 3:
        if (
          document.getElementById('PermuationOptionsSingles').checked &&
          document.getElementById('PermuationOptionsSingles_sub3').checked
        )
          ret_val = true;
        break;
      case 4:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsSingles').checked &&
          document.getElementById('PermuationOptionsSingles_sub4').checked
        )
          ret_val = true;
        break;
      case 5:
        if (
          document.getElementById('PermuationOptionsDoubles').checked &&
          document.getElementById('PermuationOptionsDoubles_sub1').checked
        )
          ret_val = true;
        break;
      case 6:
        if (
          document.getElementById('PermuationOptionsDoubles').checked &&
          document.getElementById('PermuationOptionsDoubles_sub2').checked
        )
          ret_val = true;
        break;
      case 7:
        if (
          document.getElementById('PermuationOptionsDoubles').checked &&
          document.getElementById('PermuationOptionsDoubles_sub3').checked
        )
          ret_val = true;
        break;
      case 8:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsDoubles').checked &&
          document.getElementById('PermuationOptionsDoubles_sub4').checked
        )
          ret_val = true;
        break;
      case 9:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsUpsDowns').checked &&
          document.getElementById('PermuationOptionsUpsDowns_sub1').checked
        )
          ret_val = true;
        break;
      case 10:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsUpsDowns').checked &&
          document.getElementById('PermuationOptionsUpsDowns_sub2').checked
        )
          ret_val = true;
        break;
      case 11:
        if (
          document.getElementById('PermuationOptionsTriples').checked &&
          (!document.getElementById('PermuationSubOptionsTriples1') ||
            document.getElementById('PermuationOptionsTriples_sub1').checked)
        )
          ret_val = true;
        break;
      case 12:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsTriples').checked &&
          document.getElementById('PermuationOptionsTriples_sub2').checked
        )
          ret_val = true;
        break;
      case 13:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsTriples').checked &&
          document.getElementById('PermuationOptionsTriples_sub3').checked
        )
          ret_val = true;
        break;
      case 14:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsTriples').checked &&
          document.getElementById('PermuationOptionsTriples_sub4').checked
        )
          ret_val = true;
        break;
      case 15:
        if (
          !usingTriplets() &&
          document.getElementById('PermuationOptionsQuads').checked &&
          (!document.getElementById('PermuationOptionsQuads_sub1') ||
            document.getElementById('PermuationOptionsQuads_sub1').checked)
        )
          ret_val = true;
        break;
      default:
        console.log('bad case in groove_writer.js:shouldDisplayPermutationForSection()');
        return false;
      //break;
    }

    return ret_val;
  }

  // use the permutation options to count the number of active permutation sections
  function get_numberOfActivePermutationSections() {
    var max_num = get_numSectionsFor_permutation_array();
    var total_on = 0;

    for (var i = 0; i < max_num; i++) {
      if (shouldDisplayPermutationForSection(i)) total_on++;
    }

    return total_on;
  }

  // query the clickable UI and generate a 32 element array representing the notes of one measure
  // note: the ui may have fewer notes, but we scale them to fit into the 32 elements proportionally
  // If using triplets returns 48 notes.   Otherwise always 32.
  //
  // (note: Only one measure, not all the notes on the page if multiple measures are present)
  // Return value is the number of notes.
  // Read one measure of the clickable grid into the passed-in arrays. Thin
  // wrapper: threads GrooveWriter's layout + row-visibility state into the
  // extracted gridState reader.
  function get32NoteArrayFromClickableUI(
    Sticking_Array,
    HH_Array,
    Snare_Array,
    Kick_Array,
    Toms_Array,
    startIndexForClickableUI
  ) {
    return _grid.get32NoteArrayFromClickableUI(
      Sticking_Array,
      HH_Array,
      Snare_Array,
      Kick_Array,
      Toms_Array,
      startIndexForClickableUI,
      {
        notesPerMeasure: class_notes_per_measure,
        numBeatsPerMeasure: class_num_beats_per_measure,
        noteValuePerMeasure: class_note_value_per_measure,
        // an open sticking row counts too, even while empty: the sheet then keeps the room for its letters
        stickingsVisible: isStickingsVisible() || stickingRowOpen(),
        tomsVisible: isTomsVisible(),
      }
    );
  }
  function stickingRowOpen() {
    for (var m = 0; m < class_number_of_measures; m++) if (class_rows_open[m] && class_rows_open[m].stick) return true;
    return false;
  }

  // each of the instruments can be muted.   Check the UI and zero out the array if the instrument is marked as muted
  // for a particular measure
  function muteArrayFromClickableUI(
    Sticking_Array,
    HH_Array,
    Snare_Array,
    Kick_Array,
    Toms_Array,
    measureIndex
  ) {
    return _grid.muteArrayFromClickableUI(
      Sticking_Array,
      HH_Array,
      Snare_Array,
      Kick_Array,
      Toms_Array,
      measureIndex,
      isInstrumentMuted
    );
  }

  function createMidiUrlFromClickableUI(MIDI_type) {
    var Sticking_Array = get_empty_note_array_in_32nds();
    var HH_Array = get_empty_note_array_in_32nds();
    var Snare_Array = get_empty_note_array_in_32nds();
    var Kick_Array = get_empty_note_array_in_32nds();
    var Toms_Array = [
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(), // Drumsheet: the left kick
    ];

    var i,
      new_snare_array,
      num_notes_for_swing = 16;

    var metronomeFrequency = root.getMetronomeFrequency();

    // just the first measure
    var num_notes = get32NoteArrayFromClickableUI(
      Sticking_Array,
      HH_Array,
      Snare_Array,
      Kick_Array,
      Toms_Array,
      0
    );
    muteArrayFromClickableUI(Sticking_Array, HH_Array, Snare_Array, Kick_Array, Toms_Array, 0);

    var midiFile = new Midi.File();
    var midiTrack = new Midi.Track();
    midiFile.addTrack(midiTrack);

    midiTrack.setTempo(root.myGrooveUtils.getTempo());
    midiTrack.setInstrument(0, 0x13);

    var swing_percentage = root.myGrooveUtils.getSwing() / 100;

    // all of the permutations use just the first measure
    switch (class_permutation_type) {
      case 'kick_16ths':
        var numSections = get_numSectionsFor_permutation_array();

        // compute sections with different kick patterns
        for (i = 0; i < numSections; i++) {
          if (shouldDisplayPermutationForSection(i)) {
            var new_kick_array;

            if (
              document.getElementById('PermuationOptionsSkipSomeFirstNotes') &&
              document.getElementById('PermuationOptionsSkipSomeFirstNotes').checked
            )
              new_kick_array = get_kick16th_permutation_array_minus_some(i);
            else new_kick_array = get_kick16th_permutation_array(i);

            // grab hi-hat foots from existing kick array and merge it in.
            Kick_Array = _perm.filter_kick_array_for_permutation(Kick_Array);
            new_kick_array = _perm.merge_kick_arrays(new_kick_array, Kick_Array);

            root.myGrooveUtils.MIDI_from_HH_Snare_Kick_Arrays(
              midiTrack,
              HH_Array,
              Snare_Array,
              new_kick_array,
              Toms_Array,
              MIDI_type,
              metronomeFrequency,
              num_notes,
              num_notes_for_swing,
              swing_percentage,
              class_num_beats_per_measure,
              class_note_value_per_measure
            );
          }
        }
        break;

      case 'snare_16ths': // use the hh & snare from the user
        numSections = get_numSectionsFor_permutation_array();

        //compute sections with different snare patterns
        for (i = 0; i < numSections; i++) {
          if (shouldDisplayPermutationForSection(i)) {
            if (
              document.getElementById('PermuationOptionsAccentGridDiddled') &&
              document.getElementById('PermuationOptionsAccentGridDiddled').checked
            )
              new_snare_array = get_snare_accent_with_diddle_permutation_array(i);
            else if (
              document.getElementById('PermuationOptionsAccentGrid') &&
              document.getElementById('PermuationOptionsAccentGrid').checked
            )
              new_snare_array = get_snare_accent_permutation_array(i);
            else new_snare_array = get_snare_permutation_array(i);

            root.myGrooveUtils.MIDI_from_HH_Snare_Kick_Arrays(
              midiTrack,
              HH_Array,
              new_snare_array,
              Kick_Array,
              Toms_Array,
              MIDI_type,
              metronomeFrequency,
              num_notes,
              num_notes_for_swing,
              swing_percentage,
              class_num_beats_per_measure,
              class_note_value_per_measure
            );
          }
        }
        break;

      case 'none':
      /* falls through */
      default:
        if (class_time_division < 16)
          num_notes_for_swing = (8 * class_num_beats_per_measure) / class_note_value_per_measure;
        else
          num_notes_for_swing = (16 * class_num_beats_per_measure) / class_note_value_per_measure;

        // Ben: play only the selected bars (loop / play-from), each cut to its own meter
        class_play_timeline = [];
        barsToPlay(MIDI_type == 'our_MIDI').forEach(function (barIndex) {
          Sticking_Array = get_empty_note_array_in_32nds();
          HH_Array = get_empty_note_array_in_32nds();
          Snare_Array = get_empty_note_array_in_32nds();
          Kick_Array = get_empty_note_array_in_32nds();
          Toms_Array = [
            get_empty_note_array_in_32nds(),
            get_empty_note_array_in_32nds(),
            get_empty_note_array_in_32nds(),
            get_empty_note_array_in_32nds(),
            get_empty_note_array_in_32nds(), // Drumsheet: the left kick
          ];
          get32NoteArrayFromClickableUI(
            Sticking_Array,
            HH_Array,
            Snare_Array,
            Kick_Array,
            Toms_Array,
            class_notes_per_measure * barIndex
          );
          muteArrayFromClickableUI(
            Sticking_Array,
            HH_Array,
            Snare_Array,
            Kick_Array,
            Toms_Array,
            barIndex
          );
          var meter = meterFor(barIndex);
          var len = Math.round(num_notes * barFrac(barIndex));
          var cut = (arr) => arr.slice(0, len);
          class_play_timeline.push({ bar: barIndex, slots: len });
          root.myGrooveUtils.MIDI_from_HH_Snare_Kick_Arrays(
            midiTrack,
            cut(HH_Array),
            cut(Snare_Array),
            cut(Kick_Array),
            Toms_Array.map(cut),
            MIDI_type,
            metronomeFrequency,
            len,
            (num_notes_for_swing * len) / num_notes,
            swing_percentage,
            meter[0],
            meter[1]
          );
        });
        break;
    }

    var midi_url = 'data:audio/midi;base64,' + btoa(midiFile.toBytes());

    return midi_url;
  }

  root.MIDISaveAs = function () {
    var midi_url = createMidiUrlFromClickableUI('general_MIDI');

    // save as
    document.location = midi_url;
  };

  // creates a grooveData class from the clickable UI elements of the page
  //
  root.grooveDataFromClickableUI = function () {
    var myGrooveData = new root.myGrooveUtils.grooveDataNew();

    myGrooveData.notesPerMeasure = class_notes_per_measure;
    myGrooveData.timeDivision = class_time_division;
    myGrooveData.numberOfMeasures = class_number_of_measures;
    myGrooveData.measureMeters = metersArrayOrNull();
    myGrooveData.beatGrid = beatGridString();
    myGrooveData.numBeats = class_num_beats_per_measure;
    myGrooveData.noteValue = class_note_value_per_measure;
    myGrooveData.showStickings = isStickingsVisible();
    myGrooveData.showToms = isTomsVisible();
    myGrooveData.title = document.getElementById('tuneTitle').value;
    myGrooveData.author = document.getElementById('tuneAuthor').value;
    myGrooveData.comments = document.getElementById('tuneComments').value;
    myGrooveData.showLegend = document.getElementById('showLegend').checked;
    myGrooveData.swingPercent = root.myGrooveUtils.getSwing();
    myGrooveData.tempo = root.myGrooveUtils.getTempo();
    myGrooveData.metronomeFrequency = root.getMetronomeFrequency();
    myGrooveData.kickStemsUp = true;

    // Ben: ask once, not for every note (each check searches the whole page)
    var stickingsVisible = isStickingsVisible();
    var tomsVisible = isTomsVisible();
    for (var i = 0; i < class_number_of_measures; i++) {
      var total_notes = class_notes_per_measure * class_number_of_measures;
      myGrooveData.sticking_array = [];
      myGrooveData.hh_array = [];
      myGrooveData.snare_array = [];
      myGrooveData.kick_array = [];
      myGrooveData.kick2_array = [];
      myGrooveData.toms_array = [[], [], [], []];

      // query the clickable UI and generate a arrays representing the notes of all measures
      for (i = 0; i < total_notes; i++) {
        // only grab the stickings if they are visible
        if (stickingsVisible) myGrooveData.sticking_array.push(get_sticking_state(i, 'ABC'));

        myGrooveData.hh_array.push(get_hh_state(i, 'ABC'));
        myGrooveData.snare_array.push(get_snare_state(i, 'ABC'));
        myGrooveData.kick_array.push(get_kick_state(i, 'ABC'));
        myGrooveData.kick2_array.push(get_kick2_state(i, 'ABC'));

        if (tomsVisible) {
          myGrooveData.toms_array[0].push(get_tom_state(i, 1, 'ABC'));
          myGrooveData.toms_array[1].push(get_tom_state(i, 2, 'ABC'));
          myGrooveData.toms_array[2].push(get_tom_state(i, 3, 'ABC'));
          myGrooveData.toms_array[3].push(get_tom_state(i, 4, 'ABC'));
        } else {
          myGrooveData.toms_array[0].push(false);
          myGrooveData.toms_array[1].push(false);
          myGrooveData.toms_array[2].push(false);
          myGrooveData.toms_array[3].push(false);
        }
      }
    }

    return myGrooveData;
  };

  // called by the HTML when changes happen to forms that require the ABC to update
  root.refresh_ABC = function () {
    updateSheetMusic();
  };

  // Want to create something like this:
  //
  // {{GrooveTab
  // |HasTempo=90
  // |HasSwingPercent=0
  // |HasDivision=16
  // |HasMeasures=2
  // |HasNotesPerMeasure=32
  // |HasTimeSignature=4/4
  // |HasHiHatTab=x---o---+---x---x---o---+---x---x---o---+---x---x---o---+---x---
  // |HasSnareAccentTab=--------O-------------------O-----------O---------------O-------
  // |HasSnareOtherTab=--------------g-------------------g-----------g-----------------
  // |HasKickTab=o---------------o---o---------------o-----------o---o---------o-
  // |HasFootOtherTab=----------------------------------------------------------------
  // |HasTom1Tab=--------------------------------------------------------o-------
  // |HasTom4Tab=----------------o---------------------------------------o-------
  // |HasEditData=?GDB_Author=1&TimeSig=4/4&Div=32&Tempo=80&Measures=2&H=|--x-----x---x-------------------|--x-----x---x-------------------|&S=|----g-----g-------------ooo-o-o-|----g-----g-----------------gggg|&K=|o-----x-------o-o---------------|o-----x-------o-o---------------|&T1=|--------------------------------|------------------------x-------|&T4=|----------------x---------------|------------------------x-------|
  // }}
  //
  root.updateGrooveDBSource = function () {
    var dbSource = document.getElementById('GrooveDB_source');
    if (!dbSource || dbSource.style.display == 'none') return; // nothing to update
    // Ben: also skip it while its section is hidden (it always is, outside GrooveDB authoring,
    // whose stylesheet shows it): building it reads the whole grid again
    var dbBox = dbSource.closest('#GrooveDB_MetaData');
    if (dbBox && getComputedStyle(dbBox).display == 'none') return;

    var myGrooveData = root.grooveDataFromClickableUI();

    var notesPerMeasureInTab = root.myGrooveUtils.calc_notes_per_measure(
      fullSizeDivision(class_time_division),
      class_num_beats_per_measure,
      class_note_value_per_measure
    );
    var maxNotesInTab = myGrooveData.numberOfMeasures * notesPerMeasureInTab;

    // scale up all the arrays to 48 or 32 notes so that they look normalized

    myGrooveData.hh_array = root.myGrooveUtils.scaleNoteArrayToFullSize(
      myGrooveData.hh_array,
      myGrooveData.numberOfMeasures,
      myGrooveData.notesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue
    );
    myGrooveData.snare_array = root.myGrooveUtils.scaleNoteArrayToFullSize(
      myGrooveData.snare_array,
      myGrooveData.numberOfMeasures,
      myGrooveData.notesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue
    );
    myGrooveData.kick_array = root.myGrooveUtils.scaleNoteArrayToFullSize(
      myGrooveData.kick_array,
      myGrooveData.numberOfMeasures,
      myGrooveData.notesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue
    );
    myGrooveData.toms_array[0] = root.myGrooveUtils.scaleNoteArrayToFullSize(
      myGrooveData.toms_array[0],
      myGrooveData.numberOfMeasures,
      myGrooveData.notesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue
    );
    myGrooveData.toms_array[3] = root.myGrooveUtils.scaleNoteArrayToFullSize(
      myGrooveData.toms_array[3],
      myGrooveData.numberOfMeasures,
      myGrooveData.notesPerMeasure,
      myGrooveData.numBeats,
      myGrooveData.noteValue
    );

    var DBString = '{{GrooveTab';

    DBString += '\n|HasTempo=' + myGrooveData.tempo;
    DBString += '\n|HasSwingPercent=' + myGrooveData.swingPercent;
    DBString += '\n|HasDivision=' + myGrooveData.notesPerMeasure;
    DBString += '\n|HasMeasures=' + myGrooveData.numberOfMeasures;
    DBString += '\n|HasNotesPerMeasure=' + notesPerMeasureInTab;
    DBString += '\n|HasTimeSignature=' + myGrooveData.numBeats + '/' + myGrooveData.noteValue;
    DBString +=
      '\n|HasHiHatTab=' +
      root.myGrooveUtils.tabLineFromAbcNoteArray(
        'H',
        myGrooveData.hh_array,
        true,
        true,
        maxNotesInTab,
        0
      );
    DBString +=
      '\n|HasSnareAccentTab=' +
      root.myGrooveUtils.tabLineFromAbcNoteArray(
        'S',
        myGrooveData.snare_array,
        true,
        false,
        maxNotesInTab,
        0
      );
    DBString +=
      '\n|HasSnareOtherTab=' +
      root.myGrooveUtils.tabLineFromAbcNoteArray(
        'S',
        myGrooveData.snare_array,
        false,
        true,
        maxNotesInTab,
        0
      );
    DBString +=
      '\n|HasKickTab=' +
      root.myGrooveUtils.tabLineFromAbcNoteArray(
        'K',
        myGrooveData.kick_array,
        true,
        false,
        maxNotesInTab,
        0
      );
    DBString +=
      '\n|HasFootOtherTab=' +
      root.myGrooveUtils.tabLineFromAbcNoteArray(
        'K',
        myGrooveData.kick_array,
        false,
        true,
        maxNotesInTab,
        0
      );
    DBString +=
      '\n|HasTom1Tab=' +
      root.myGrooveUtils.tabLineFromAbcNoteArray(
        'T1',
        myGrooveData.toms_array[0],
        false,
        true,
        maxNotesInTab,
        0
      );
    DBString +=
      '\n|HasTom4Tab=' +
      root.myGrooveUtils.tabLineFromAbcNoteArray(
        'T4',
        myGrooveData.toms_array[3],
        false,
        true,
        maxNotesInTab,
        0
      );
    DBString += '\n|HasEditData=' + class_undo_stack[class_undo_stack.length - 1];

    DBString += '\n}}';

    document.getElementById('GrooveDB_source').value = DBString;
  };

  root.undoCommand = function () {
    flushSheetMusic(); // a tap from a moment ago must be on the undo list first
    if (class_undo_stack.length > 1) {
      var undoURL = class_undo_stack.pop();
      root.AddItemToUndoOrRedoStack(undoURL, class_redo_stack); // add to redo stack
      // the one we want to load is behind the head, since all changes go on the undo stack immediately
      // no need to pop, since it would just get added right back on anyways
      undoURL = class_undo_stack[class_undo_stack.length - 1];
      loadUndoStep(undoURL);
    }
  };
  // Ben: loading an undo/redo step is not a new step (it could clear the redo list); the step is kept the way
  // this page writes it (the phone editor's in-between steps are written by js/phoneViewBridge.js)
  function loadUndoStep(url) {
    class_hold_undo = true;
    try {
      set_Default_notes(url);
    } finally {
      class_hold_undo = false;
    }
    var now = get_FullURLForPage();
    class_undo_stack[class_undo_stack.length - 1] = now.slice(now.indexOf('?'));
  }

  root.redoCommand = function () {
    flushSheetMusic();
    if (class_redo_stack.length > 0) {
      var redoURL = class_redo_stack.pop();
      root.AddItemToUndoOrRedoStack(redoURL, class_undo_stack); // add to undo stack
      loadUndoStep(redoURL);
    }
  };

  // push the new URL on the undo or redo stack
  // keep the stacks at a managable size
  root.AddItemToUndoOrRedoStack = function (newURL, ourStack, noClear) {
    if (!ourStack) return false;

    if (newURL == class_undo_stack[class_undo_stack.length - 1]) {
      //debugPrintUndoRedoStack();
      return false; // no change, so don't push
    }

    ourStack.push(newURL);
    while (ourStack.length > constant_undo_stack_max_size) ourStack.shift();

    //debugPrintUndoRedoStack();

    return true;
  };

  root.AddFullURLToUndoStack = function (fullURL) {
    var urlFragment;

    var searchData = fullURL.indexOf('?');

    urlFragment = fullURL.slice(searchData);

    // clear redo array whenever we add a new valid element to the stack
    // when we undo, we end up with a null push that returns false here
    if (root.AddItemToUndoOrRedoStack(urlFragment, class_undo_stack)) {
      class_redo_stack = [];
    }
  };

  // update the current URL so that reloads and history traversal and link shares and bookmarks work correctly
  var class_hold_undo = false; // Ben: while the phone editor applies an edit (one edit = one undo step)
  // Ben: set by the phone editor (js/phoneViewBridge.js): told about every change and where the player is
  root.benOnChange = /** @type {((url: string) => void) | null} */ (null);
  root.benOnPlayPos = /** @type {((pos: {bar: number, frac: number} | null) => void) | null} */ (null);
  root.updateCurrentURL = function () {
    var newURL = get_FullURLForPage();
    var newTitle = false;

    if (!class_hold_undo) root.AddFullURLToUndoStack(newURL);

    var title = document.getElementById('tuneTitle').value.trim();
    if (title !== '') newTitle = title;

    var author = document.getElementById('tuneAuthor').value.trim();
    if (author !== '') {
      if (title) newTitle += ' by ' + author;
      else newTitle = 'Groove by ' + author;
    }

    if (!newTitle) newTitle = class_app_title;

    document.title = newTitle;
    try {
      window.history.replaceState(null, newTitle, newURL);
    } catch (err) {
      /* empty */
    }

    if (root.myGrooveUtils.debugMode) {
      // put the search data on the bottom of the page to make it easy to cut & paste
      var searchDataEle = document.getElementById('URLSearchData');
      if (searchDataEle) {
        var searchIndex = newURL.indexOf('?');
        var searchURL = newURL.substring(searchIndex).replace('Debug=1&', '');
        searchDataEle.innerHTML = '<p style="margin-left: 10px;"><b>' + searchURL + '</b><p>';
      }
    }
    // Ben: the phone editor (js/phoneViewBridge.js) loads every change made here
    if (root.benOnChange) root.benOnChange(newURL);
  };

  function generate_ABC(renderWidth) {
    var Sticking_Array = get_empty_note_array_in_32nds();
    var HH_Array = get_empty_note_array_in_32nds();
    var Snare_Array = get_empty_note_array_in_32nds();
    var Kick_Array = get_empty_note_array_in_32nds();
    var Toms_Array = [
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(),
      get_empty_note_array_in_32nds(), // Drumsheet: the left kick
    ];
    var numSections = get_numSectionsFor_permutation_array();
    var i, new_snare_array, post_abc;
    var num_notes = get32NoteArrayFromClickableUI(
      Sticking_Array,
      HH_Array,
      Snare_Array,
      Kick_Array,
      Toms_Array,
      0
    );

    // abc header boilerplate
    var tuneTitle = document.getElementById('tuneTitle').value;
    var tuneAuthor = document.getElementById('tuneAuthor').value;
    var tuneComments = document.getElementById('tuneComments').value;
    var showLegend = document.getElementById('showLegend').checked;
    root.myGrooveUtils.isLegendVisable = showLegend;

    var fullABC = '';

    switch (class_permutation_type) {
      case 'kick_16ths': // use the hh & snare from the user
        numSections = get_numSectionsFor_permutation_array();

        fullABC = root.myGrooveUtils.get_top_ABC_BoilerPlate(
          class_permutation_type != 'none',
          tuneTitle,
          tuneAuthor,
          tuneComments,
          showLegend,
          usingTriplets(),
          false,
          class_num_beats_per_measure,
          class_note_value_per_measure,
          renderWidth
        );
        root.myGrooveUtils.note_mapping_array = [];

        // compute sections with different kick patterns
        for (i = 0; i < numSections; i++) {
          if (shouldDisplayPermutationForSection(i)) {
            var new_kick_array;

            if (
              document.getElementById('PermuationOptionsSkipSomeFirstNotes') &&
              document.getElementById('PermuationOptionsSkipSomeFirstNotes').checked
            )
              new_kick_array = get_kick16th_permutation_array_minus_some(i);
            else new_kick_array = get_kick16th_permutation_array(i);

            // grab hi-hat foots from existing kick array and merge it in.
            Kick_Array = _perm.filter_kick_array_for_permutation(Kick_Array);
            new_kick_array = _perm.merge_kick_arrays(new_kick_array, Kick_Array);

            var flags = _perm.get_permutation_display_flags(i, shouldDisplayPermutationForSection);
            post_abc = get_permutation_post_ABC(i, flags.isLast);

            fullABC += get_permutation_pre_ABC(i, flags.showTitle);
            fullABC += root.myGrooveUtils.create_ABC_from_snare_HH_kick_arrays(
              Sticking_Array,
              HH_Array,
              Snare_Array,
              new_kick_array,
              Toms_Array,
              post_abc,
              num_notes,
              class_time_division,
              num_notes,
              true,
              class_num_beats_per_measure,
              class_note_value_per_measure
            );
            root.myGrooveUtils.note_mapping_array = root.myGrooveUtils.note_mapping_array.concat(
              root.myGrooveUtils.create_note_mapping_array_for_highlighting(
                HH_Array,
                Snare_Array,
                new_kick_array,
                Toms_Array,
                num_notes
              )
            );
          }
        }
        break;

      case 'snare_16ths': // use the hh & kick from the user
        numSections = get_numSectionsFor_permutation_array();

        fullABC = root.myGrooveUtils.get_top_ABC_BoilerPlate(
          class_permutation_type != 'none',
          tuneTitle,
          tuneAuthor,
          tuneComments,
          showLegend,
          usingTriplets(),
          false,
          class_num_beats_per_measure,
          class_note_value_per_measure,
          renderWidth
        );
        root.myGrooveUtils.note_mapping_array = [];

        //compute 16 sections with different snare patterns
        for (i = 0; i < numSections; i++) {
          if (shouldDisplayPermutationForSection(i)) {
            if (
              document.getElementById('PermuationOptionsAccentGridDiddled') &&
              document.getElementById('PermuationOptionsAccentGridDiddled').checked
            )
              new_snare_array = get_snare_accent_with_diddle_permutation_array(i);
            else if (
              document.getElementById('PermuationOptionsAccentGrid') &&
              document.getElementById('PermuationOptionsAccentGrid').checked
            )
              new_snare_array = get_snare_accent_permutation_array(i);
            else new_snare_array = get_snare_permutation_array(i);

            flags = _perm.get_permutation_display_flags(i, shouldDisplayPermutationForSection);
            post_abc = get_permutation_post_ABC(i, flags.isLast);

            fullABC += get_permutation_pre_ABC(i, flags.showTitle);
            fullABC += root.myGrooveUtils.create_ABC_from_snare_HH_kick_arrays(
              Sticking_Array,
              HH_Array,
              new_snare_array,
              Kick_Array,
              Toms_Array,
              post_abc,
              num_notes,
              class_time_division,
              num_notes,
              true,
              class_num_beats_per_measure,
              class_note_value_per_measure
            );
            root.myGrooveUtils.note_mapping_array = root.myGrooveUtils.note_mapping_array.concat(
              root.myGrooveUtils.create_note_mapping_array_for_highlighting(
                HH_Array,
                new_snare_array,
                Kick_Array,
                Toms_Array,
                num_notes
              )
            );
          }
        }
        break;

      case 'none':
      /* falls through */
      default:
        fullABC = root.myGrooveUtils.get_top_ABC_BoilerPlate(
          class_permutation_type != 'none',
          tuneTitle,
          tuneAuthor,
          tuneComments,
          showLegend,
          usingTriplets(),
          true,
          meterFor(0)[0],
          meterFor(0)[1],
          renderWidth
        );
        // Ben: bar numbers above every bar
        fullABC = fullABC.replace('%%stretchlast', '%%measurenb 1\n%%measurefont calibri 11\n%%stretchlast');
        root.myGrooveUtils.note_mapping_array = [];
        class_bar_map_start = [];
        var prevMeter = meterFor(0).join('/');

        var numberOfMeasuresPerLine = sheetBarsPerLine();
        var addon_abc;
        // Ben: full lines fill the width; only a short last line (fewer bars than the others)
        // keeps its natural proportions instead of being stretched flat
        if (class_number_of_measures % numberOfMeasuresPerLine !== 0)
          fullABC = fullABC.replace('%%stretchlast 1', '%%stretchlast 0');

        for (i = 0; i < class_number_of_measures; i++) {
          // we already go the array states above, don't get it again.
          if (i > 0) {
            // reset arrays
            Sticking_Array = get_empty_note_array_in_32nds();
            HH_Array = get_empty_note_array_in_32nds();
            Snare_Array = get_empty_note_array_in_32nds();
            Kick_Array = get_empty_note_array_in_32nds();
            Toms_Array = [
              get_empty_note_array_in_32nds(),
              get_empty_note_array_in_32nds(),
              get_empty_note_array_in_32nds(),
              get_empty_note_array_in_32nds(),
              get_empty_note_array_in_32nds(), // Drumsheet: the left kick
            ];

            get32NoteArrayFromClickableUI(
              Sticking_Array,
              HH_Array,
              Snare_Array,
              Kick_Array,
              Toms_Array,
              class_notes_per_measure * i
            );
          }

          if (i + 1 == class_number_of_measures) {
            // last measure
            addon_abc = '|\n';
          } else if ((i + 1) % numberOfMeasuresPerLine === 0) {
            // new line measure
            addon_abc = '\n';
          } else {
            // continuation measure
            addon_abc = '\\\n';
          }
          // Ben: this bar has its own meter and may be shorter than the base measure
          var barMeter = meterFor(i);
          var barLen = Math.round(num_notes * barFrac(i));
          var cutBar = (arr) => arr.slice(0, barLen);
          var barABC = root.myGrooveUtils.create_ABC_from_snare_HH_kick_arrays(
            cutBar(Sticking_Array),
            cutBar(HH_Array),
            cutBar(Snare_Array),
            cutBar(Kick_Array),
            Toms_Array.map(cutBar),
            addon_abc,
            barLen,
            class_time_division,
            barLen,
            true,
            barMeter[0],
            barMeter[1]
          );
          if (barMeter.join('/') != prevMeter) barABC = addInlineMeter(barABC, barMeter[0], barMeter[1]);
          prevMeter = barMeter.join('/');
          fullABC += barABC;
          class_bar_map_start[i] = root.myGrooveUtils.note_mapping_array.length;
          root.myGrooveUtils.note_mapping_array = root.myGrooveUtils.note_mapping_array.concat(
            root.myGrooveUtils.create_note_mapping_array_for_highlighting(
              cutBar(HH_Array),
              cutBar(Snare_Array),
              cutBar(Kick_Array),
              Toms_Array.map(cutBar),
              barLen
            )
          );
        }

        break;
    }

    return fullABC;
  }

  // this is called by a bunch of places anytime we modify the musical notes on the page
  // this will recreate the ABC code and will then use the ABC to rerender the sheet music
  // on the page.
  // Ben: bars per line: user setting, else by screen width (print: 2)
  function sheetBarsPerLine() {
    var setting = getBarsPerLineSetting();
    if (setting) return setting;
    if (root._benPrintLayout) return 2;
    var tgt = document.getElementById('svgTarget');
    var sheetW = (tgt || {}).offsetWidth || 1000;
    var pop = benPopupOpen();
    if (pop && class_permutation_type == 'none') {
      var room = popupRoom();
      return windowBarsPerLine(room.w, room.h, class_number_of_measures, class_notes_per_measure >= 32 ? 560 : 330, class_line_units);
    }
    if (pop) sheetW = benPop.innerWidth - 40;
    // beside the editor, the sheet has a whole column to itself: as few bars per line (= notes as big)
    // as still fit its height. Too many bars for that: it scrolls.
    var split = document.documentElement.classList.contains('ben-split');
    if (split && !pop && class_permutation_type == 'none') {
      var div = document.getElementById('sheetMusicDiv');
      var H = div ? div.clientHeight - 80 : 0;
      // the width the lines are really drawn at (margins and padding left out), from the last drawing
      var drawn = tgt && tgt.querySelector(':scope > svg');
      var W = drawn && drawn.getBoundingClientRect().width > 100 ? drawn.getBoundingClientRect().width : sheetW * 0.8;
      var fit = fillBarsPerLine(W, H, class_number_of_measures, class_notes_per_measure >= 32 ? 560 : 330);
      if (fit) return fit;
    }
    // a phone held sideways: little height, so more bars per line (notes about their normal size)
    var shortScreen = window.matchMedia && window.matchMedia('(max-height: 520px)');
    if (shortScreen && shortScreen.matches)
      return Math.max(1, Math.round(sheetW / ((class_notes_per_measure >= 32 ? 560 : 330) * 0.75 * 1.1)));
    return Math.max(1, Math.round(sheetW / (class_notes_per_measure >= 32 ? 1100 : 760)));
  }
  // height of one line of the sheet in SVG units (measured after every redraw: toms, stickings… make it taller)
  var class_line_units = 75;
  function fillBarsPerLine(W, H, n, perBar) {
    if (W < 150 || H < 150) return 0;
    for (var b = 1; b <= 8; b++) {
      var scale = W / ((b * perBar + 40) * 0.75); // see updateSheetMusic: the SVG is scaled to the width
      if (scale > 1.7) continue; // big enough: not bigger than this
      if (Math.ceil(n / b) * class_line_units * scale <= H) return b;
    }
    return 0;
  }

  // Ben: a note tap only changes one cell, but redrawing the sheet takes a while (most of it
  // the browser laying out the new sheet). Let the browser show the tapped cell first and
  // redraw the sheet right after. Anything that needs the sheet, the link or the undo list to
  // be up to date (undo, redo, share, save, ...) calls flushSheetMusic() first.
  var class_sheet_music_pending = false;
  var class_sheet_music_raf = 0;
  var class_sheet_music_timer = 0;
  function scheduleSheetMusic() {
    if (class_sheet_music_pending) return;
    class_sheet_music_pending = true;
    class_sheet_music_raf = requestAnimationFrame(function () {
      class_sheet_music_raf = 0;
      class_sheet_music_timer = setTimeout(function () {
        class_sheet_music_timer = 0;
        if (class_sheet_music_pending) updateSheetMusic();
      }, 0);
    });
  }
  function flushSheetMusic() {
    if (class_sheet_music_pending) updateSheetMusic();
  }
  root.flushSheetMusic = flushSheetMusic;

  function updateSheetMusic() {
    if (class_sheet_music_pending) {
      class_sheet_music_pending = false;
      if (class_sheet_music_raf) cancelAnimationFrame(class_sheet_music_raf);
      if (class_sheet_music_timer) clearTimeout(class_sheet_music_timer);
      class_sheet_music_raf = class_sheet_music_timer = 0;
    }
    var renderWidth = 600;
    var svgTarget = document.getElementById('svgTarget');
    if (svgTarget) {
      renderWidth = svgTarget.offsetWidth - 100;
      renderWidth = Math.floor(renderWidth * 0.6); // reduce width by 20% (This actually makes the notes bigger, because we scale up everything to max width)
    }
    // Ben: give every bar a fixed amount of room, so bars keep the same proportions however
    // wide the screen is (no more flat, stretched bars). The SVG is scaled up to the screen.
    if (class_permutation_type == 'none') {
      var perBar = class_notes_per_measure >= 32 ? 560 : 330;
      renderWidth = sheetBarsPerLine() * perBar + 40;
    }

    var fullABC = generate_ABC(renderWidth);

    document.getElementById('ABCsource').value = fullABC;
    root.updateGrooveDBSource();

    root.myGrooveUtils.midiNoteHasChanged(); // pretty likely the case

    // update the current URL so that reloads and history traversal and link shares and bookmarks work correctly
    root.updateCurrentURL();

    root.displayNewSVG();
  }

  // called by generate_ABC to remake the sheet music on the page
  root.displayNewSVG = function () {
    var svgTarget = document.getElementById('svgTarget'),
      diverr = document.getElementById('diverr');

    var abc_source = document.getElementById('ABCsource').value;
    var svg_return = root.myGrooveUtils.renderABCtoSVG(abc_source);

    diverr.innerHTML = svg_return.error_html;
    svgTarget.innerHTML = svg_return.svg;
    if (class_permutation_type == 'none' && !root._benPrintLayout) {
      var hs = Array.prototype.map.call(svgTarget.querySelectorAll(':scope > svg'), function (s) {
        return Number((s.getAttribute('viewBox') || '').split(/[\s,]+/)[3]) || 0;
      }).filter(Boolean);
      if (hs.length) class_line_units = Math.max(50, Math.min(220, hs.reduce((a, b) => a + b, 0) / hs.length + 6));
    }
    centerShortSheet(svgTarget);
    root.myGrooveUtils.abcNoteNumCurrentlyHighlighted = -1; // the new sheet has no highlight yet
    renderSheetOverlay();
    renderRideRows();
    mirrorSheetToPopup();
    renderMiniMap();
  };

  // A groove shorter than a line (one bar on a wide screen) is drawn at the left of its line.
  // Shift the view so it sits in the middle, at the same size.
  function centerShortSheet(svgTarget) {
    var svgs = svgTarget.querySelectorAll(':scope > svg');
    if (svgs.length !== 1) return; // several lines: the last one stays left, like printed music
    var svg = svgs[0];
    var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some(isNaN)) return;
    var bb;
    try {
      bb = svg.getBBox();
    } catch (e) {
      return; // not laid out (hidden): leave it
    }
    if (!bb || !bb.width) return;
    var shift = vb[2] / 2 - (bb.x + bb.width / 2);
    if (shift < 4) return;
    svg.setAttribute('viewBox', [vb[0] - shift, vb[1], vb[2], vb[3]].join(' '));
    svg._benContentX = bb.x; // where the music starts, for the clickable bar areas
  }

  // Render an SVG that is good for download.
  // Constant size at 2000x200
  function downloadImages(imageType) {
    var abc_source = generate_ABC(800);
    var svg_obj = root.myGrooveUtils.renderABCtoSVG(abc_source);
    var filename;
    var tune_title = document.getElementById('tuneTitle').value;

    if (tune_title.length == 0) {
      filename = 'notation.';
    } else {
      filename = tune_title;
    }
    filename += imageType;

    var svg_images = svg_obj.svg.split('</svg>');
    // that split should always create at least 2 since it will match that </svg> if there is only one
    // since the split creates an extra one reduce the length by 1
    for (var i = 0; i < svg_images.length - 1; i++) {
      var myPablo = Pablo(svg_images[i] + '</svg>');
      var width = parseFloat(myPablo.attr('width'));
      var height = parseFloat(myPablo.attr('height'));
      var imageRatio = height / width;
      var newWidth = 2000;
      var newHeight = Math.round(newWidth * imageRatio);
      var newBoxWidth = Math.round(newWidth * 0.8);
      var newBoxHeight = Math.round(newHeight * 0.8);
      myPablo.attr('width', newWidth + 'px');
      myPablo.attr('height', newHeight + 'px');
      myPablo.attr('viewBox', '0 0 ' + newBoxWidth + ' ' + newBoxHeight);
      myPablo.children('g').attr('transform', 'scale(2)');

      myPablo.download(imageType, filename, function (result) {
        if (result.error) {
          alert('An error occurred when trying to convert the sheet music to a PNG file.');
        }
      });
    }
  }

  root.PNGSaveAs = function () {
    Pablo.support.image.png(function (acceptable) {
      if (acceptable) {
        downloadImages('png');
      } else {
        alert("Sorry, this browser can't export PNG images");
      }
    });
  };

  root.SVGSaveAs = function () {
    downloadImages('svg');
  };

  root.ShowHideABCResults = function () {
    var ABCResults = document.getElementById('ABC_Results');

    if (ABCResults.style.display == 'block') ABCResults.style.display = 'none';
    else ABCResults.style.display = 'block';

    return false; // don't follow the link
  };

  // remove a measure from the page
  // measureNum is indexed starting at 1, not 0
  root.closeMeasureButtonClick = function (measureNum) {
    var uiStickings = '';
    var uiHH = '';
    var uiTom1 = '';
    var uiTom2 = '';
    var uiTom3 = '';
    var uiTom4 = '';
    var uiSnare = '';
    var uiKick = '';
    var uiKick2 = '';

    // get the encoded notes out of the UI.
    // run through all the measure, but don't include the one that we are deleting
    var topIndex = class_notes_per_measure * class_number_of_measures;
    for (var i = 0; i < topIndex; i++) {
      // skip the range we are deleting
      if (
        i < (measureNum - 1) * class_notes_per_measure ||
        i >= measureNum * class_notes_per_measure
      ) {
        uiStickings += get_sticking_state(i, 'URL');
        uiHH += get_hh_state(i, 'URL');
        uiTom1 += get_tom_state(i, 1, 'URL');
        uiTom2 += get_tom_state(i, 2, 'URL');
        uiTom3 += get_tom_state(i, 3, 'URL');
        uiTom4 += get_tom_state(i, 4, 'URL');
        uiSnare += get_snare_state(i, 'URL');
        uiKick += get_kick_state(i, 'URL');
        uiKick2 += get_kick2_state(i, 'URL');
      }
    }

    class_number_of_measures--;

    root.expandAuthoringViewWhenNecessary(class_notes_per_measure, class_number_of_measures);

    changeDivisionWithNotes(
      class_time_division,
      uiStickings,
      uiHH,
      uiTom1,
      uiTom4,
      uiSnare,
      uiKick,
      uiTom2,
      uiTom3,
      uiKick2
    );

    updateSheetMusic();
  };

  // add a measure to the page
  // currently always at the end of the measures
  // copy the notes from the last measure to the new measure
  root.addMeasureButtonClick = function (event) {
    var uiStickings = '';
    var uiHH = '';
    var uiTom1 = '';
    var uiTom2 = '';
    var uiTom3 = '';
    var uiTom4 = '';
    var uiSnare = '';
    var uiKick = '';
    var uiKick2 = '';
    var i;

    // get the encoded notes out of the UI.
    var topIndex = class_notes_per_measure * class_number_of_measures;
    for (i = 0; i < topIndex; i++) {
      uiStickings += get_sticking_state(i, 'URL');
      uiHH += get_hh_state(i, 'URL');
      uiTom1 += get_tom_state(i, 1, 'URL');
      uiTom2 += get_tom_state(i, 2, 'URL');
      uiTom3 += get_tom_state(i, 3, 'URL');
      uiTom4 += get_tom_state(i, 4, 'URL');
      uiSnare += get_snare_state(i, 'URL');
      uiKick += get_kick_state(i, 'URL');
      uiKick2 += get_kick2_state(i, 'URL');
    }

    // run the the last measure twice to default in some notes
    for (i = topIndex - class_notes_per_measure; i < topIndex; i++) {
      uiStickings += get_sticking_state(i, 'URL');
      uiHH += get_hh_state(i, 'URL');
      uiTom1 += get_tom_state(i, 1, 'URL');
      uiTom2 += get_tom_state(i, 2, 'URL');
      uiTom3 += get_tom_state(i, 3, 'URL');
      uiTom4 += get_tom_state(i, 4, 'URL');
      uiSnare += get_snare_state(i, 'URL');
      uiKick += get_kick_state(i, 'URL');
      uiKick2 += get_kick2_state(i, 'URL');
    }

    class_number_of_measures++;

    root.expandAuthoringViewWhenNecessary(class_notes_per_measure, class_number_of_measures);

    changeDivisionWithNotes(
      class_time_division,
      uiStickings,
      uiHH,
      uiTom1,
      uiTom4,
      uiSnare,
      uiKick,
      uiTom2,
      uiTom3,
      uiKick2
    );

    class_phone_bar = class_number_of_measures - 1; // phones: show the new bar
    class_phone_part = 0;
    // reference the button and scroll it into view
    var add_measure_button = document.getElementById('addMeasureButton');
    if (add_measure_button)
      add_measure_button.scrollIntoView({ block: 'start', behavior: 'smooth' });

    updateSheetMusic();

    if (class_number_of_measures === 5)
      window.alert(
        'Please be aware that the Groove Scribe is not designed to write an entire musical score.\n' +
          'You can create as many measures as you want, but your browser may slow down as more measures are added.\n' +
          'There are also many notation features that would be useful for score writing that are not part of Groove Scribe'
      );
  };

  function showHideCSS_ClassDisplay(className, force, showElseHide, showState) {
    var myElements = document.querySelectorAll(className);
    var newStateIsOn = true;

    for (var i = 0; i < myElements.length; i++) {
      var element = myElements[i];

      if (force) {
        newStateIsOn = showElseHide;
      } else {
        // no-force means to swap on each call
        if (element.style.display == showState) newStateIsOn = false;
        else newStateIsOn = true;
      }

      if (newStateIsOn) element.style.display = showState;
      else element.style.display = 'none';
    }

    return newStateIsOn;
  }

  function showHideCSS_ClassVisibility(className, force, showElseHide) {
    var myElements = document.querySelectorAll(className);
    for (var i = 0; i < myElements.length; i++) {
      var stickings = myElements[i];

      if (force) {
        if (showElseHide) stickings.style.visibility = 'visible';
        else stickings.style.visibility = 'hidden';
      } else {
        // no-force means to swap on each call
        if (stickings.style.visibility == 'visible') stickings.style.visibility = 'hidden';
        else stickings.style.visibility = 'visible';
      }
    }
  }

  // clear all the notes on all measures
  root.clearAllNotes = function () {
    for (var i = 0; i < class_number_of_measures * class_notes_per_measure; i++) {
      set_sticking_state(i, 'off');
      set_hh_state(i, 'off');
      set_tom1_state(i, 'off');
      set_tom2_state(i, 'off');
      set_tom3_state(i, 'off');
      set_tom4_state(i, 'off');
      set_snare_state(i, 'off');
      set_kick_state(i, 'off');
      set_kick2_state(i, 'off');
    }
    updateSheetMusic();
  };

  // Drumsheet: "toms in use" = the groove has tom notes (rows are shown per bar, see applyBarRows)
  function isTomsVisible() {
    return anyBarHas('toms');
  }

  // every bar at once (each bar also has its own buttons)
  root.showHideToms = function (force, showElseHide, dontRefreshScreen) {
    return setRowsEverywhere('toms', force, showElseHide, dontRefreshScreen);
  };

  function isStickingsVisible() {
    return anyBarHas('stick');
  }

  root.stickingsShowHide = function (force, showElseHide, dontRefreshScreen) {
    return setRowsEverywhere('stick', force, showElseHide, dontRefreshScreen);
  };

  // if stickings are shown in every bar, close them, else open them everywhere
  root.stickingsShowHideToggle = function () {
    setRowsEverywhere('stick', false, false, false);
  };

  // Swap Right and Left stickings if any are shown
  function reverseSticking(i) {
    var cur_state = get_sticking_state(i, 'URL');
    if (cur_state === 'R') set_sticking_state(i, 'left', false);
    else if (cur_state === 'L') set_sticking_state(i, 'right', false);
  }
  // bar: 0-based bar to reverse; leave out for every bar
  root.stickingsReverseRL = function (bar) {
    var from = bar === undefined ? 0 : bar * class_notes_per_measure;
    var to = bar === undefined ? class_number_of_measures * class_notes_per_measure : from + class_notes_per_measure;
    for (var i = from; i < to; i++) reverseSticking(i);
    updateSheetMusic();
  };

  root.printMusic = function () {
    var oldMethod = true;

    if (root.browserInfo.browser == 'Chrome' && root.browserInfo.platform == 'windows') {
      oldMethod = false;
    }

    if (oldMethod) {
      // css media queries wiil hide all but the music
      // force a print

      window.print();
    } else {
      // open a new window just for printing   (new method)
      var win = window.open('', class_app_title + ' Print');
      win.document.body.innerHTML = '<title>' + class_app_title + '</title>\n<center>\n';
      win.document.body.innerHTML += document.getElementById('svgTarget').innerHTML;
      win.document.body.innerHTML += '\n</center>';
      win.print();
    }
  };

  root.setupWriterHotKeys = function () {
    document.addEventListener('keydown', function (e) {
      // only accept the event if it not going to an INPUT field   (allow for range types)
      if (
        e.target.type == 'range' ||
        (e.target.tagName.toUpperCase() != 'INPUT' && e.target.tagName.toUpperCase() != 'TEXTAREA')
      ) {
        switch (e.which) {
          case 90: // ctrl-z
            if (e.ctrlKey) {
              // ctrl-z
              root.undoCommand();
              return false;
            }
            break;

          case 89: // ctrl-y
            if (e.ctrlKey) {
              // ctrl-y
              root.redoCommand();
              return false;
            }
            break;

          case 37: // left arrow
            // left arrow
            root.myGrooveUtils.downTempo();
            return false;
          //break;

          case 39: // right arrow
            // right arrow
            root.myGrooveUtils.upTempo();
            return false;
          //break;

          default:
            /* DEBUG
					else if(e.ctrlKey && e.which !=17 && e.target.type != "text") {
					alert("Key is: " + e.which);
					}
					 */
            break;
        }
      }
      return true; // let the default handler deal with the keypress
    });
  };

  root.swapViewEditMode = function (dontUpdateURL) {
    var view_edit_button = document.getElementById('view-edit-switch');

    if (root.myGrooveUtils.viewMode) {
      showHideCSS_ClassDisplay('.edit-block', true, true, 'block'); // show

      if (view_edit_button) view_edit_button.innerHTML = 'Switch to VIEW mode';
      root.myGrooveUtils.viewMode = false;

      if (!dontUpdateURL) root.updateCurrentURL();
    } else {
      showHideCSS_ClassDisplay('.edit-block', true, false, 'block'); // hide

      if (view_edit_button) view_edit_button.innerHTML = 'Switch to EDIT mode';
      root.myGrooveUtils.viewMode = true;
      if (!dontUpdateURL) root.updateCurrentURL();
    }
    var pvUpdate = /** @type {any} */ (window).benPhoneViewUpdate;
    if (pvUpdate) pvUpdate(); // view mode: the classic page
  };

  // public function.
  // This function initializes the data for the groove Scribe web page
  root.runsOnPageLoad = function () {
    root.setupWriterHotKeys(); // there are other hot keys in GrooveUtils for the midi player

    setupPermutationMenu();
    root.setTimeSigLabel();

    // if Mode != "view" put into edit mode  (we default to view mode to prevent screen flicker)
    if ('view' != root.myGrooveUtils.getQueryVariableFromURL('Mode', 'edit'))
      root.swapViewEditMode(true);

    // set the background and text color of the current subdivision
    selectButton(document.getElementById('subdivision_' + class_notes_per_measure + 'ths'));

    // add html for the midi player
    root.myGrooveUtils.AddMidiPlayerToPage('midiPlayer', class_time_division);

    // load the groove from the URL data if it was passed in.
    set_Default_notes(window.location.search);

    root.myGrooveUtils.midiEventCallbacks.loadMidiDataEvent = function (myroot, playStarting) {
      var midiURL;
      if (playStarting) class_from_pass_done = false; // a new start plays from the cursor again

      if (playStarting && class_metronome_count_in_active) {
        midiURL = root.myGrooveUtils.MIDI_build_midi_url_count_in_track(
          class_num_beats_per_measure,
          class_note_value_per_measure
        );
        root.myGrooveUtils.midiNoteHasChanged(); // this track is temporary
        class_metronome_count_in_is_playing = true;
      } else {
        if (class_metronome_count_in_is_playing) {
          // we saved the state above so that we could reset the Offset click start, otherwise it starts on the 'e'
          class_metronome_count_in_is_playing = false;
          root.myGrooveUtils.resetMetronomeOptionsOffsetClickStartRotation();
        }
        midiURL = createMidiUrlFromClickableUI('our_MIDI');
        root.myGrooveUtils.midiResetNoteHasChanged();
      }
      root.myGrooveUtils.loadMIDIFromURL(midiURL);
      root.updateGrooveDBSource();
    };

    root.myGrooveUtils.midiEventCallbacks.notePlaying = function (
      myroot,
      note_type,
      percent_complete
    ) {
      if (note_type == 'complete' && class_metronome_auto_speed_up_active) {
        // reload with new tempo
        root.myGrooveUtils.midiNoteHasChanged();
        root.metronomeAutoSpeedUpTempoUpdate();
      }
      // played from a bar to the end: from now on the whole groove repeats (from bar 1)
      if (note_type == 'complete' && !class_metronome_count_in_is_playing && !class_from_pass_done &&
          class_play_from !== null && !loopRange()) {
        class_from_pass_done = true;
        root.myGrooveUtils.midiNoteHasChanged();
      }

      hilight_note(note_type, percent_complete);
      playClockNote(note_type, percent_complete);
    };

    root.myGrooveUtils.oneTimeInitializeMidi();

    // enable or disable swing
    root.myGrooveUtils.swingEnabled(
      root.myGrooveUtils.doesDivisionSupportSwing(class_notes_per_measure)
    );

    // Ben: redraw the sheet once resizing has settled, and only when the width changed: on
    // phones the address bar hides/shows while scrolling, which resizes the height only
    var lastSheetWidth = window.innerWidth;
    var lastSheetHeight = window.innerHeight;
    var resizeTimer = 0;
    window.onresize = function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        // the sheet beside the editor fills its column: a taller window can take bigger notes
        var tall = document.documentElement.classList.contains('ben-split') && window.innerHeight !== lastSheetHeight;
        lastSheetHeight = window.innerHeight;
        if (window.innerWidth === lastSheetWidth && !tall) return;
        lastSheetWidth = window.innerWidth;
        root.refresh_ABC();
      }, 150);
    };

    root.browserInfo = root.myGrooveUtils.getBrowserInfo();
    if (root.browserInfo.browser == 'MSIE' && root.browserInfo.version < 10) {
      window.alert(
        'This browser has been detected as: ' +
          root.browserInfo.browser +
          ' ver: ' +
          root.browserInfo.version +
          '.\n' +
          'This version of IE is unsupported.   Please use Chrome or Firefox instead'
      );
    } else if (
      root.browserInfo.browser == 'Safari' &&
      root.browserInfo.platform == 'windows' &&
      root.browserInfo.version < 535
    ) {
      window.alert(
        'This browser has been detected as: ' +
          root.browserInfo.browser +
          ' ver: ' +
          root.browserInfo.version +
          '.\n' +
          'This version of Safari is unsupported.   Please use Chrome instead'
      );
    }
    if (root.myGrooveUtils.debugMode) {
      var debugOutput = document.getElementById('debugOutput');
      if (debugOutput) {
        debugOutput.innerHTML +=
          '<div>This browser has been detected as: ' +
          root.browserInfo.browser +
          ' ver: ' +
          root.browserInfo.version +
          '.<br>' +
          root.browserInfo.uastring +
          '<br>Running on: ' +
          root.browserInfo.platform +
          '</div>';
      }
    }

    if (root.myGrooveUtils.is_touch_device()) {
      setTimeout(function () {
        window.scrollTo(0, 1);
      }, 1000);
    }

    // get updates when the tempo changes
    root.myGrooveUtils.tempoChangeCallback = root.tempoChangeCallback;
  };

  // called right before the midi reloads for the next replay
  // set the new tempo based on the delta required for the time interval
  var class_our_midi_start_time = null;
  var class_our_midi_start_tempo = 0;
  var class_our_last_midi_tempo_increase_time = null;
  var class_our_last_midi_tempo_increase_remainder = 0;
  root.metronomeAutoSpeedUpTempoUpdate = function () {
    var totalTempoIncreaseAmount = 1;
    if (document.getElementById('metronomeAutoSpeedupTempoIncreaseAmount'))
      totalTempoIncreaseAmount = parseInt(
        document.getElementById('metronomeAutoSpeedupTempoIncreaseAmount').value,
        10
      );
    var tempoIncreaseInterval = 60;
    if (document.getElementById('metronomeAutoSpeedupTempoIncreaseInterval')) {
      tempoIncreaseInterval = parseInt(
        document.getElementById('metronomeAutoSpeedupTempoIncreaseInterval').value,
        10
      );
      tempoIncreaseInterval = tempoIncreaseInterval * 60; // turn mins to secs
    }

    var keepIncreasingForever = false;
    if (document.getElementById('metronomeAutoSpeedUpKeepGoingForever'))
      keepIncreasingForever = document.getElementById(
        'metronomeAutoSpeedUpKeepGoingForever'
      ).checked;

    var curTempo = root.myGrooveUtils.getTempo();

    var midiStartTime = root.myGrooveUtils.getMidiStartTime();
    if (class_our_midi_start_time != midiStartTime) {
      class_our_midi_start_time = midiStartTime;
      class_our_last_midi_tempo_increase_remainder = 0;
      class_our_last_midi_tempo_increase_time = new Date(0);
      class_our_midi_start_tempo = curTempo;
    } else if (!keepIncreasingForever) {
      if (curTempo >= class_our_midi_start_tempo + totalTempoIncreaseAmount) {
        return; // don't increase any more after we have gone up the total amount
      }
    }
    var totalMidiPlayTime = root.myGrooveUtils.getMidiPlayTime();
    var timeDiffMilliseconds =
      totalMidiPlayTime.getTime() - class_our_last_midi_tempo_increase_time.getTime();
    var tempoDiffFloat =
      totalTempoIncreaseAmount * (timeDiffMilliseconds / (tempoIncreaseInterval * 1000));

    // round the number down, but keep track of the remainder so we carry it forward.   Otherwise
    // rounding errors cause us to be way off.
    tempoDiffFloat += class_our_last_midi_tempo_increase_remainder;
    var tempoDiffInt = Math.floor(tempoDiffFloat);
    class_our_last_midi_tempo_increase_remainder = tempoDiffFloat - tempoDiffInt;

    class_our_last_midi_tempo_increase_time = totalMidiPlayTime;

    if (!keepIncreasingForever) {
      if (curTempo + tempoDiffInt > class_our_midi_start_tempo + totalTempoIncreaseAmount) {
        // increase to the total max amount, then we are done
        tempoDiffInt = class_our_midi_start_tempo + totalTempoIncreaseAmount - curTempo;
      }
    }

    if (tempoDiffInt > 0) root.myGrooveUtils.setTempo(root.myGrooveUtils.getTempo() + tempoDiffInt);
  };

  // takes a string of notes encoded in a serialized string and sets the notes on or off
  // uses drum tab format adapted from wikipedia: http://en.wikipedia.org/wiki/Drum_tablature
  //
  //
  //  HiHat support:
  //      x: normal
  //      X: accent
  //      o: open
  //		+: close
  //      c: crash
  //      r: ride
  //      b: ride bell
  //      m: cow bell (more)
  //      s: stacker
  //      -: off
  //
  //   Snare support:
  //      o: normal
  //      O: accent
  //      f: flam
  //      d: drag
  //      g: ghost
  //      x: cross stick
  //      r: rim click
  //      -: off
  //
  //   Kick support:
  //      o: normal
  //      x: hi hat splash with foot
  //      X: kick & hi hat splash with foot simultaneously
  //
  //  Note that "|" and " " will be skipped so that standard drum tabs can be applied
  //  Example:
  //     H=|x---x---x---x---|x---x---x---x---|x---x---x---x---|
  // or  H=x-x-x-x-x-x-x-x-x-x-x-x-
  //     S=|----o-------o---|----o-------o---|----o-------o---|
  // or  S=--o---o---o---o---o---o-
  //     B=|o-------o-------|o-------o-o-----|o-----o-o-------|
  // or  B=o---o---o----oo-o--oo---|
  //
  function setNotesFromURLData(drumType, noteString, numberOfMeasures) {
    var setFunction;

    if (drumType == 'Stickings') {
      setFunction = set_sticking_state;
    } else if (drumType == 'H') {
      setFunction = set_hh_state;
    } else if (drumType == 'T1') {
      setFunction = set_tom1_state;
    } else if (drumType == 'T2') {
      setFunction = set_tom2_state;
    } else if (drumType == 'T3') {
      setFunction = set_tom3_state;
    } else if (drumType == 'T4') {
      setFunction = set_tom4_state;
    } else if (drumType == 'S') {
      setFunction = set_snare_state;
    } else if (drumType == 'K') {
      setFunction = set_kick_state;
    } else if (drumType == 'K2') {
      setFunction = set_kick2_state;
    }

    // decode the %7C url encoding types
    noteString = decodeURIComponent(noteString);

    // ignore ":" and "|" by removing them
    var notes = noteString.replace(/:|\|/g, '');

    // multiple measures of "how_many_notes"
    var notesOnScreen = class_notes_per_measure * numberOfMeasures;

    var noteStringScaler = 1;
    var displayScaler = 1;
    if (notes.length > notesOnScreen && notes.length / notesOnScreen >= 2) {
      // if we encounter a 16th note groove for an 8th note board, let's scale it	down
      noteStringScaler = Math.ceil(notes.length / notesOnScreen);
    } else if (notes.length < notesOnScreen && notesOnScreen / notes.length >= 2) {
      // if we encounter a 8th note groove for an 16th note board, let's scale it up
      displayScaler = Math.ceil(notesOnScreen / notes.length);
    }

    //  DisplayIndex is the index into the notes on the HTML page  starts at 1/32\n%%flatbeams
    var displayIndex = 0;
    var topDisplay = class_notes_per_measure * class_number_of_measures;
    for (
      var i = 0;
      i < notes.length && displayIndex < topDisplay;
      i += noteStringScaler, displayIndex += displayScaler
    ) {
      switch (notes[i]) {
        case '$':
          setFunction(displayIndex, 'and', false);
          break;
        case '1':
          setFunction(displayIndex, '1', false);
          break;
        case 'a':
          setFunction(displayIndex, 'a', false);
          break;
        case 'B':
          if (drumType == 'Stickings') setFunction(displayIndex, 'both', false);
          break;
        case 'b':
          if (drumType == 'H') setFunction(displayIndex, 'ride_bell', false);
          else if (drumType == 'S') setFunction(displayIndex, 'buzz', false);
          break;
        case 'c':
          if (drumType == 'Stickings') setFunction(displayIndex, 'count', false);
          else setFunction(displayIndex, 'crash', false);
          break;
        case 'e':
          setFunction(displayIndex, 'e', false);
          break;
        case 'g':
          setFunction(displayIndex, 'ghost', false);
          break;
        case 'f':
          setFunction(displayIndex, 'flam', false);
          break;
        case 'd':
          setFunction(displayIndex, 'drag', false);
          break;
        case 'l':
        case 'L':
          if (drumType == 'Stickings') setFunction(displayIndex, 'left', false);
          break;
        case 'm':
          if (drumType == 'H') setFunction(displayIndex, 'cow_bell', false);
          break;
        case 'n':
          if (drumType == 'H') setFunction(displayIndex, 'metronome_normal', false);
          break;
        case 'N':
          if (drumType == 'H') setFunction(displayIndex, 'metronome_accent', false);
          break;
        case 'O':
          setFunction(displayIndex, 'accent', false);
          break;
        case 'o':
          if (drumType == 'H') setFunction(displayIndex, 'open', false);
          else setFunction(displayIndex, 'normal', false);
          break;
        case 'r':
        case 'R':
          if (drumType == 'H') setFunction(displayIndex, 'ride', false);
          else if (drumType == 'Stickings') setFunction(displayIndex, 'right', false);
          else if (drumType == 'S') setFunction(displayIndex, 'rim', false);
          break;
        case 's':
          setFunction(displayIndex, 'stacker', false);
          break;
        case 'C':
          if (drumType == 'H') setFunction(displayIndex, 'crash2', false);
          break;
        case 'x':
          if (drumType == 'S') setFunction(displayIndex, 'xstick', false);
          else if (drumType == 'K') setFunction(displayIndex, 'splash', false);
          else setFunction(displayIndex, 'normal', false);
          break;
        case 'X':
          if (drumType == 'K') setFunction(displayIndex, 'kick_and_splash', false);
          else setFunction(displayIndex, 'accent', false);
          break;
        case '+':
          setFunction(displayIndex, 'close', false);
          break;
        case '-':
          setFunction(displayIndex, 'off', false);
          break;
        default:
          console.log('Bad note in setNotesFromURLData: ' + notes[i]);
          break;
      }
    }
  }

  function setNotesFromABCArray(drumType, abcArray, numberOfMeasures) {
    var setFunction;

    // multiple measures of "how_many_notes"
    var notesOnScreen = class_notes_per_measure * numberOfMeasures;

    var noteStringScaler = 1;
    var displayScaler = 1;
    if (abcArray.length > notesOnScreen && abcArray.length / notesOnScreen >= 2) {
      // if we encounter a 16th note groove for an 8th note board, let's scale it	down
      noteStringScaler = Math.ceil(abcArray.length / notesOnScreen);
    } else if (abcArray.length < notesOnScreen && notesOnScreen / abcArray.length >= 2) {
      // if we encounter a 8th note groove for an 16th note board, let's scale it up
      displayScaler = Math.ceil(notesOnScreen / abcArray.length);
    }

    if (drumType == 'Stickings') {
      setFunction = set_sticking_state;
    } else if (drumType == 'H') {
      setFunction = set_hh_state;
    } else if (drumType == 'T1') {
      setFunction = set_tom1_state;
    } else if (drumType == 'T2') {
      setFunction = set_tom2_state;
    } else if (drumType == 'T3') {
      setFunction = set_tom3_state;
    } else if (drumType == 'T4') {
      setFunction = set_tom4_state;
    } else if (drumType == 'S') {
      setFunction = set_snare_state;
    } else if (drumType == 'K') {
      setFunction = set_kick_state;
    } else if (drumType == 'K2') {
      setFunction = set_kick2_state;
    }

    //  DisplayIndex is the index into the notes on the HTML page  starts at 1/32\n%%flatbeams
    var displayIndex = 0;
    var topDisplay = class_notes_per_measure * class_number_of_measures;
    for (
      var i = 0;
      i < abcArray.length && displayIndex < topDisplay;
      i += noteStringScaler, displayIndex += displayScaler
    ) {
      switch (abcArray[i]) {
        case constant_ABC_STICK_R:
          setFunction(displayIndex, 'right', false);
          break;
        case constant_ABC_STICK_L:
          setFunction(displayIndex, 'left', false);
          break;
        case constant_ABC_STICK_BOTH:
          setFunction(displayIndex, 'both', false);
          break;
        case constant_ABC_STICK_COUNT:
          setFunction(displayIndex, 'count', false);
          break;
        case constant_ABC_STICK_OFF:
          setFunction(displayIndex, 'off', false);
          break;
        case constant_ABC_HH_Ride:
          setFunction(displayIndex, 'ride', false);
          break;
        case constant_ABC_HH_Ride_Bell:
          setFunction(displayIndex, 'ride_bell', false);
          break;
        case constant_ABC_HH_Cow_Bell:
          setFunction(displayIndex, 'cow_bell', false);
          break;
        case constant_ABC_HH_Crash:
          setFunction(displayIndex, 'crash', false);
          break;
        case constant_ABC_HH_Stacker:
          setFunction(displayIndex, 'stacker', false);
          break;
        case constant_ABC_HH_Crash2:
          setFunction(displayIndex, 'crash2', false);
          break;
        case constant_ABC_HH_Metronome_Normal:
          setFunction(displayIndex, 'metronome_normal', false);
          break;
        case constant_ABC_HH_Metronome_Accent:
          setFunction(displayIndex, 'metronome_accent', false);
          break;
        case constant_ABC_HH_Open:
          setFunction(displayIndex, 'open', false);
          break;
        case constant_ABC_HH_Close:
          setFunction(displayIndex, 'close', false);
          break;
        case constant_ABC_HH_Accent:
          setFunction(displayIndex, 'accent', false);
          break;
        case constant_ABC_HH_Normal:
          setFunction(displayIndex, 'normal', false);
          break;
        case constant_ABC_T1_Normal:
          setFunction(displayIndex, 'normal', false);
          break;
        case constant_ABC_T2_Normal:
          setFunction(displayIndex, 'normal', false);
          break;
        case constant_ABC_T3_Normal:
          setFunction(displayIndex, 'normal', false);
          break;
        case constant_ABC_T4_Normal:
          setFunction(displayIndex, 'normal', false);
          break;
        case constant_ABC_SN_Ghost:
          setFunction(displayIndex, 'ghost', false);
          break;
        case constant_ABC_SN_Accent:
          setFunction(displayIndex, 'accent', false);
          break;
        case constant_ABC_SN_Normal:
          setFunction(displayIndex, 'normal', false);
          break;
        case constant_ABC_SN_Flam:
          setFunction(displayIndex, 'flam', false);
          break;
        case constant_ABC_SN_Drag:
          setFunction(displayIndex, 'drag', false);
          break;
        case constant_ABC_SN_XStick:
          setFunction(displayIndex, 'xstick', false);
          break;
        case constant_ABC_SN_Rim:
          setFunction(displayIndex, 'rim', false);
          break;
        case constant_ABC_SN_Buzz:
          setFunction(displayIndex, 'buzz', false);
          break;
        case constant_ABC_KI_SandK:
          setFunction(displayIndex, 'kick_and_splash', false);
          break;
        case constant_ABC_KI_Splash:
          setFunction(displayIndex, 'splash', false);
          break;
        case constant_ABC_KI_Normal:
        case constant_ABC_KI_Left:
          setFunction(displayIndex, 'normal', false);
          break;
        case false:
          setFunction(displayIndex, 'off', false);
          break;
        default:
          console.log('Bad note in setNotesFromABCArray: ' + abcArray[i]);
          break;
      }
    }
  }

  // get a really long URL that encodes all of the notes and the rest of the state of the page.
  // this will allow us to bookmark or reference a groove and handle undo/redo.
  //
  function get_FullURLForPage(url_destination) {
    flushSheetMusic();
    var myGrooveData = root.grooveDataFromClickableUI();
    return root.myGrooveUtils.getUrlStringFromGrooveData(myGrooveData, url_destination);
  }

  root.show_MetronomeAutoSpeedupConfiguration = function () {
    var popup = document.getElementById('metronomeAutoSpeedupConfiguration');

    if (popup) {
      popup.style.display = 'block';
    }

    document.getElementById('metronomeAutoSpeedupTempoIncreaseAmountOutput').innerHTML =
      document.getElementById('metronomeAutoSpeedupTempoIncreaseAmount').value;
    document.getElementById('metronomeAutoSpeedupTempoIncreaseIntervalOutput').innerHTML =
      document.getElementById('metronomeAutoSpeedupTempoIncreaseInterval').value;
  };

  root.close_MetronomeAutoSpeedupConfiguration = function (type) {
    var popup = document.getElementById('metronomeAutoSpeedupConfiguration');

    if (popup) popup.style.display = 'none';
  };

  root.timeSigPopupOpen = function (type) {
    var popup = document.getElementById('timeSigPopup');

    if (popup) popup.style.display = 'block';
  };

  // turns on or off triplet 1/4 and 1/8 note selection based on the current time sig setting
  root.setTimeDivisionSelectionOnOrOff = function () {
    // check for incompatible odd time signature division  9/16 and 1/8 notes for instance
    if (((8 * class_num_beats_per_measure) / class_note_value_per_measure) % 1 != 0) {
      addOrRemoveKeywordFromClassById('subdivision_8ths', 'disabled', true);
    } else {
      addOrRemoveKeywordFromClassById('subdivision_8ths', 'disabled', false);
    }

    if (class_note_value_per_measure != 4) {
      // triplets are too complicated right now outside of x/4 time.
      // disable them

      addOrRemoveKeywordFromClassById('subdivision_12ths', 'disabled', true);
      addOrRemoveKeywordFromClassById('subdivision_24ths', 'disabled', true);
      addOrRemoveKeywordFromClassById('subdivision_48ths', 'disabled', true);
    } else {
      addOrRemoveKeywordFromClassById('subdivision_12ths', 'disabled', false);
      addOrRemoveKeywordFromClassById('subdivision_24ths', 'disabled', false);
      addOrRemoveKeywordFromClassById('subdivision_48ths', 'disabled', false);
    }
  };

  root.setTimeSigLabel = function () {
    // turn on/off special features that are only available in 4/4 time

    // set the label
    document.getElementById('timeSigLabel').innerHTML =
      '<sup>' +
      class_num_beats_per_measure +
      '</sup>/<sub>' +
      class_note_value_per_measure +
      '</sub>';
  };

  root.timeSigPopupClose = function (type, callback) {
    var popup = document.getElementById('timeSigPopup');

    if (popup) popup.style.display = 'none';

    // ignore type "cancel"
    if (type == 'ok') {
      // Ben: the popup sets the time signature of every bar; keeps the notes that still fit
      var newTimeSigTop = parseInt(document.getElementById('timeSigPopupTimeSigTop').value, 10);
      var newTimeSigBottom = parseInt(
        document.getElementById('timeSigPopupTimeSigBottom').value,
        10
      );
      var bars = readBars();
      bars.forEach(function (bar) {
        bar.meter = [newTimeSigTop, newTimeSigBottom];
        var cells = Math.floor((bar.div * newTimeSigTop) / newTimeSigBottom);
        BAR_INSTRUMENTS.forEach(function (inst) {
          var arr = bar.notes[inst].slice(0, cells);
          while (arr.length < cells) arr.push('-');
          bar.notes[inst] = arr;
        });
        bar.levels = [];
      });
      var newDiv = parseInt(class_time_division, 10);
      if (newDiv % 12 === 0 && newTimeSigBottom != 4) newDiv = 16;
      if (!Number.isInteger((newDiv * newTimeSigTop) / newTimeSigBottom)) newDiv = 16;
      if (!Number.isInteger((newDiv * newTimeSigTop) / newTimeSigBottom)) newDiv = 32;
      commitBars(bars, newDiv);
    }
    if (callback) {
      callback();
    }
  };

  root.updateRangeLabel = function (event, idToUpdate) {
    var element = document.getElementById(idToUpdate);

    if (element) {
      element.innerHTML = event.currentTarget.value;
    }
  };

  root.fillInFullURLInFullURLPopup = function () {
    document.getElementById('embedCodeCheckbox').checked = false; // uncheck embedCodeCheckbox
    document.getElementById('shortenerCheckbox').checked = false; // uncheck shortenerCheckbox

    var popup = document.getElementById('fullURLPopup');
    if (popup) {
      var fullURL = get_FullURLForPage();
      var textField = document.getElementById('fullURLPopupTextField');
      textField.value = fullURL;

      popup.style.display = 'block';

      // select the URL for copy/paste
      textField.focus();
      textField.select();
    }
  };

  root.show_FullURLPopup = function () {
    document.getElementById('fullURLPopup');


    // open the popup with full url and try to load short in the background
    root.fillInFullURLInFullURLPopup();
    // default is to use shortened url
    fillInShortenedURLInFullURLPopup(get_FullURLForPage(), 'fullURLPopupTextField');
  };

  root.copyShareURLToClipboard = function () {
    var copyText = document.getElementById('fullURLPopupTextField');

    copyText.select();
    // hack fix for mobile
    copyText.setSelectionRange(0, 99999);

    document.execCommand('copy');
  };

  root.close_FullURLPopup = function () {
    var popup = document.getElementById('fullURLPopup');

    if (popup) popup.style.display = 'none';
    var dlg = document.getElementById('benShareDialog');
    if (dlg) dlg.style.display = 'none';
  };

  // Drumsheet: the Share window (replaces Groove Scribe's "Share Your Groove" popup).
  // In shared links "|" is written as %7C: chat apps and mail programs cut a link at a "|".
  // Links with a plain "|" (older Drumsheet and Groove Scribe links) open just the same.
  // class_share_bar: the bar the Share window is sharing on its own (right-click on a bar of the
  // sheet), or null for the whole groove
  var class_share_bar = null;
  function shareURL(dest) {
    return class_share_bar === null
      ? get_FullURLForPage(dest)
      : root.myGrooveUtils.getUrlStringFromGrooveData(barGrooveData(class_share_bar), dest);
  }
  function shareLink(dest) {
    return shareURL(dest).replace(/\|/g, '%7C');
  }
  // the groove as it is now, cut down to bar m alone (its meter, grid and notes)
  function barGrooveData(m) {
    flushSheetMusic();
    var gd = root.grooveDataFromClickableUI();
    var npm = gd.notesPerMeasure;
    var cut = function (arr) {
      return arr.slice(m * npm, (m + 1) * npm);
    };
    gd.numberOfMeasures = 1;
    gd.hh_array = cut(gd.hh_array);
    gd.snare_array = cut(gd.snare_array);
    gd.kick_array = cut(gd.kick_array);
    gd.sticking_array = cut(gd.sticking_array);
    gd.toms_array = gd.toms_array.map(cut);
    gd.measureMeters = gd.measureMeters ? [gd.measureMeters[m]] : null;
    gd.beatGrid = gd.beatGrid ? gd.beatGrid.split(',')[m] || null : null;
    return gd;
  }
  var PRACTIME = 'https://practime.app/';
  // Practime (screens/write.js) picks the groove up from ?ds= and shows it in its Drumsheet screen
  function openInPractime(count) {
    var full = shareURL();
    var q = full.slice(full.indexOf('?') + 1);
    window.open(PRACTIME + '?ds=' + encodeURIComponent(q) + '#/leraar/drumsheet', '_blank', 'noopener');
    window.benCount && window.benCount(count);
  }
  // the Practise button next to Share (practise it yourself or give it as homework, in Practime)
  root.sendAsHomework = function () {
    class_share_bar = null; // always the whole groove
    openInPractime('bottom-homework');
  };
  function copyText(text, btn) {
    var done = function () {
      var was = btn.innerHTML;
      btn.innerHTML = '<i class="fa fa-check"></i> Copied';
      setTimeout(function () {
        btn.innerHTML = was;
      }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(done, function () {
        legacyCopy();
      });
    else legacyCopy();
    function legacyCopy() {
      var f = document.querySelector('#benShareDialog .ben-share-url');
      f.focus();
      f.select();
      f.setSelectionRange(0, 99999);
      try {
        document.execCommand('copy');
        done();
      } catch (e) {
        /* the text stays selected: copy it by hand */
      }
    }
  }
  // bar: a bar index to share that bar on its own; left out (or not a number), the whole groove
  root.show_FullURLPopup = function (bar) {
    class_share_bar = typeof bar === 'number' && bar >= 0 && bar < class_number_of_measures ? bar : null;
    var dlg = document.getElementById('benShareDialog');
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.id = 'benShareDialog';
      dlg.setAttribute('role', 'dialog');
      dlg.setAttribute('aria-label', 'Share this groove');
      dlg.innerHTML =
        '<div class="ben-dlg-card"><div class="ben-dlg-title">Share this groove</div>' +
        '<div class="ben-dlg-sub">The link holds the whole groove: whoever opens it sees and hears it. Nothing is uploaded.</div>' +
        '<button type="button" class="ben-dlg-go ben-share-native"><i class="fa fa-share-alt"></i> Share…</button>' +
        '<div class="ben-share-row"><textarea class="ben-share-url" rows="1" readonly aria-label="Link to this groove"></textarea>' +
        '<button type="button" class="ben-share-copy"><i class="fa fa-copy"></i> Copy</button></div>' +
        '<label class="ben-share-embed"><input type="checkbox"> Embed code for a website</label>' +
        '<button type="button" class="ben-share-practime"><span aria-hidden="true">&#127891;</span> <span><b>Practise it or give it as homework in Practime</b>' +
        '<small>Opens Practime with this groove: add it to your own exercises or to a student\'s homework</small></span></button>' +
        '<div class="ben-dlg-buttons"><button type="button" class="ben-dlg-cancel">Close</button></div></div>';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) root.close_FullURLPopup();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && dlg.style.display === 'flex') root.close_FullURLPopup();
      });
      dlg.querySelector('.ben-dlg-cancel').onclick = root.close_FullURLPopup;
      var field = dlg.querySelector('.ben-share-url');
      var embed = dlg.querySelector('.ben-share-embed input');
      embed.onchange = function () {
        fill();
      };
      dlg.querySelector('.ben-share-copy').onclick = function () {
        copyText(field.value, this);
        window.benCount && window.benCount(embed.checked ? 'share-embed' : 'share-copy');
      };
      dlg.querySelector('.ben-share-native').onclick = function () {
        var title = (document.getElementById('tuneTitle') || {}).value || 'Drum groove';
        if (class_share_bar !== null) title += ' (bar ' + (class_share_bar + 1) + ')';
        navigator.share({ title: title + ' · Drumsheet', url: shareLink() }).catch(function () {});
        window.benCount && window.benCount('share-native');
      };
      dlg.querySelector('.ben-share-practime').onclick = function () {
        openInPractime('share-practime');
      };
    }
    function fill() {
      var embed = dlg.querySelector('.ben-share-embed input').checked;
      var field = dlg.querySelector('.ben-share-url');
      field.value = embed
        ? '<iframe width="100%" height="240" src="' + shareLink('display') + '" frameborder="0"></iframe>'
        : shareLink();
      field.rows = embed ? 4 : 3;
    }
    var one = class_share_bar !== null;
    dlg.setAttribute('aria-label', one ? 'Share bar ' + (class_share_bar + 1) : 'Share this groove');
    dlg.querySelector('.ben-dlg-title').textContent = one ? 'Share bar ' + (class_share_bar + 1) : 'Share this groove';
    dlg.querySelector('.ben-dlg-sub').textContent = one
      ? 'The link holds just this bar: whoever opens it sees and hears only bar ' + (class_share_bar + 1) + '. Nothing is uploaded.'
      : 'The link holds the whole groove: whoever opens it sees and hears it. Nothing is uploaded.';
    dlg.querySelector('.ben-share-practime small').textContent = one
      ? 'Opens Practime with just this bar, ready for a student\'s homework'
      : 'Opens Practime with this groove, ready for a student\'s homework';
    dlg.querySelector('.ben-share-embed input').checked = false;
    fill();
    // the phone's own share menu (WhatsApp, Messages, mail…) where there is one
    dlg.querySelector('.ben-share-native').style.display = navigator.share ? '' : 'none';
    dlg.style.display = 'flex';
  };

  function fillInShortenedURLInFullURLPopup(fullURL, cssIdOfTextFieldToFill) {
    // Ben: the old short-link service (Firebase Dynamic Links) no longer exists; show the full link
    // (also when coming back from the embed code, which would otherwise stay in the field)
    root.fillInFullURLInFullURLPopup();
    document.getElementById('shortenerCheckbox').checked = false;
    return;
    // eslint-disable-next-line no-unreachable
    document.getElementById('embedCodeCheckbox').checked = false; // uncheck embedCodeCheckbox, because it is not compatible

    var params = {
      dynamicLinkInfo: {
        domainUriPrefix: 'https://gscribe.com/share',
        link: fullURL,
      },
    };

    var xhr = new XMLHttpRequest();
    xhr.open(
      'POST',
      'https://firebasedynamiclinks.googleapis.com/v1/shortLinks?key=AIzaSyBx4So11fGFPgTI62nP-JmxrxHmuRpJ120'
    );
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onload = function () {
      if (xhr.status === 200) {
        // success
        var response = JSON.parse(xhr.responseText);
        var textField = document.getElementById(cssIdOfTextFieldToFill);
        textField.value = response.shortLink;
        // select the URL for copy/paste
        textField.focus();
        textField.select();
        document.getElementById('shortenerCheckbox').checked = true; // this is now true if isn't already
      } else {
        document.getElementById('shortenerCheckbox').checked = false; // request failed
      }
    };
    xhr.send(JSON.stringify(params));
  }

  // embed looks something like this:
  // <iframe width="100%" height="240" src="https://hosting.com/path/GrooveDisplay.html?Div=16&Title=Example..." frameborder="0" ></iframe>
  function fillInEmbedURLInFullURLPopup(fullURL, cssIdOfTextFieldToFill) {
    document.getElementById('shortenerCheckbox').checked = false; // uncheck shortenerCheckbox, because it is not compatible
    document.getElementById('embedCodeCheckbox').checked = true; // this will be true if isn't already

    var embedText =
      '<iframe width="100%" height="240" src="' + fullURL + '" frameborder="0" ></iframe>	';

    var textField = document.getElementById(cssIdOfTextFieldToFill);
    textField.value = embedText;

    // select the URL for copy/paste
    textField.focus();
    textField.select();
  }

  root.shortenerCheckboxChanged = function () {
    if (document.getElementById('shortenerCheckbox').checked) {
      fillInShortenedURLInFullURLPopup(get_FullURLForPage(), 'fullURLPopupTextField');
    } else {
      root.fillInFullURLInFullURLPopup();
    }
  };

  root.embedCodeCheckboxChanged = function () {
    if (document.getElementById('embedCodeCheckbox').checked) {
      fillInEmbedURLInFullURLPopup(get_FullURLForPage('display'), 'fullURLPopupTextField');
    } else {
      fillInShortenedURLInFullURLPopup(get_FullURLForPage(), 'fullURLPopupTextField');
    }
  };

  function set_Default_notes(encodedURLData) {
    var myGrooveData = root.myGrooveUtils.getGrooveDataFromUrlString(encodedURLData);

    class_num_beats_per_measure = myGrooveData.numBeats; // TimeSigTop
    class_note_value_per_measure = myGrooveData.noteValue; // TimeSigBottom
    class_measure_meters = (myGrooveData.measureMeters || []).map((mt) => [mt[0], mt[1]]);
    class_bar_stash = {};
    class_loop_bars = {};
    class_play_from = null;

    if (
      myGrooveData.notesPerMeasure != class_notes_per_measure ||
      class_number_of_measures != myGrooveData.numberOfMeasures
    ) {
      class_number_of_measures = myGrooveData.numberOfMeasures;
      changeDivisionWithNotes(myGrooveData.timeDivision);
    }

    root.expandAuthoringViewWhenNecessary(class_notes_per_measure, class_number_of_measures);

    setNotesFromABCArray('Stickings', myGrooveData.sticking_array, class_number_of_measures);
    setNotesFromABCArray('H', myGrooveData.hh_array, class_number_of_measures);
    setNotesFromABCArray('T1', myGrooveData.toms_array[0], class_number_of_measures);
    setNotesFromABCArray('T2', myGrooveData.toms_array[1], class_number_of_measures);
    setNotesFromABCArray('T3', myGrooveData.toms_array[2], class_number_of_measures);
    setNotesFromABCArray('T4', myGrooveData.toms_array[3], class_number_of_measures);
    setNotesFromABCArray('S', myGrooveData.snare_array, class_number_of_measures);
    setNotesFromABCArray('K', myGrooveData.kick_array, class_number_of_measures);
    if (myGrooveData.kick2_array)
      setNotesFromABCArray('K2', myGrooveData.kick2_array, class_number_of_measures);


    // a pasted link is never a title/author/comment (it would show up as a huge line on the sheet)
    var noLink = (v) => (/^\s*https?:\/\//i.test(v || '') ? '' : v);
    document.getElementById('tuneTitle').value = noLink(myGrooveData.title);

    document.getElementById('tuneAuthor').value = noLink(myGrooveData.author);

    document.getElementById('tuneComments').value = noLink(myGrooveData.comments);

    root.myGrooveUtils.setTempo(myGrooveData.tempo);

    root.myGrooveUtils.setSwing(myGrooveData.swingPercent);

    root.setMetronomeFrequency(myGrooveData.metronomeFrequency);

    class_beat_res = {}; // from the link's &Grid=, otherwise recomputed from the notes
    if (myGrooveData.beatGrid) {
      myGrooveData.beatGrid.split(',').forEach(function (barStr, m) {
        barStr.split('.').forEach(function (lv, b) {
          if (LEVEL_CELLS[lv]) class_beat_res[m + '-' + b] = lv;
        });
      });
    }
    applyGridVisibility();

    updateSheetMusic();
  }

  // Ben: the phone editor (js/phoneViewBridge.js) applies its edits here. Loops and "play from" stay unless bars
  // were added, removed or moved.
  root.benApplyURL = function (encodedURLData, keepPlay) {
    var loops = class_loop_bars,
      from = class_play_from;
    // loading passes through an in-between state (a new division before its grid): not an undo step of its own
    class_hold_undo = true;
    try {
      set_Default_notes(encodedURLData);
    } finally {
      class_hold_undo = false;
    }
    root.AddFullURLToUndoStack(get_FullURLForPage());
    if (keepPlay) {
      class_loop_bars = loops;
      class_play_from = from;
      applyGridVisibility();
    }
  };
  root.benRefit = function () {
    fitBarsToScreen();
  };
  root.benGetURL = function () {
    return get_FullURLForPage();
  };
  root.benPlayState = function () {
    return { loops: class_loop_bars, from: class_play_from };
  };
  // a permutation exercise or a view-only link needs the classic editor
  root.benClassicNeeded = function () {
    return class_permutation_type != 'none' || !!root.myGrooveUtils.viewMode;
  };
  root.benPreviewNote = function (note_val) {
    play_single_note_for_note_setting(note_val);
  };

  root.loadNewGroove = function (encodedURLData) {
    // a new groove: each bar opens the rows it has notes in (applyBarRows); undo/redo keep the rows you opened
    class_rows_open = {};
    class_rows_same = null;
    set_Default_notes(encodedURLData);
  };

  function getABCDataWithLineEndings() {
    var myABC = document.getElementById('ABCsource').value;

    // add proper line endings for windows
    myABC = myABC.replace(/\r?\n/g, '\r\n');

    return myABC;
  }

  root.saveABCtoFile = function () {
    var myABC = getABCDataWithLineEndings();

    var myURL = 'data:text/plain;charset=utf-8;base64,' + btoa(myABC);

    console.log('Use "Save As" to save the new page to a local file');
    window.open(myURL);
  };

  // change the base division to something else.
  // eg  16th to 8ths or   32nds to 8th note triplets
  // need to re-layout the html notes, change any globals and then reinitialize
  //
  // OMG this needs to be refactored really bad.   There is a GrooveData struct from groove utils that
  //      would make this whole thing much easier.  :(
  function changeDivisionWithNotes(newDivision, Stickings, HH, Tom1, Tom4, Snare, Kick, Tom2, Tom3, Kick2) {
    var oldDivision = class_time_division;
    class_time_division = newDivision;
    class_notes_per_measure = root.myGrooveUtils.calc_notes_per_measure(
      class_time_division,
      class_num_beats_per_measure,
      class_note_value_per_measure
    );

    var newHTML = '';
    for (var cur_measure = 1; cur_measure <= class_number_of_measures; cur_measure++) {
      newHTML += root.HTMLforStaffContainer(
        cur_measure,
        (cur_measure - 1) * class_notes_per_measure
      );
    }

    // rewrite the HTML for the HTML note grid
    document.getElementById('measureContainer').innerHTML = newHTML;

    // change the Permutation options too
    newHTML = root.HTMLforPermutationOptions();
    document.getElementById('PermutationOptions').innerHTML = newHTML;

    // now set the right notes on and off
    if (Stickings && HH && Tom1 && Tom4 && Snare && Kick) {
      setNotesFromURLData('Stickings', Stickings, class_number_of_measures);
      setNotesFromURLData('H', HH, class_number_of_measures);
      setNotesFromURLData('T1', Tom1, class_number_of_measures);
      setNotesFromURLData('T4', Tom4, class_number_of_measures);
      if (Tom2) setNotesFromURLData('T2', Tom2, class_number_of_measures);
      if (Tom3) setNotesFromURLData('T3', Tom3, class_number_of_measures);
      setNotesFromURLData('S', Snare, class_number_of_measures);
      setNotesFromURLData('K', Kick, class_number_of_measures);
      if (Kick2) setNotesFromURLData('K2', Kick2, class_number_of_measures);
    }

    // un-highlight the old div
    unselectButton(document.getElementById('subdivision_' + oldDivision + 'ths'));

    // highlight the new div
    selectButton(document.getElementById('subdivision_' + class_time_division + 'ths'));

    // This may disable or enable the menu
    setupPermutationMenu();

    // may turn on or off triplets and 1/4 or 1/8th notes based on time signature
    root.setTimeDivisionSelectionOnOrOff();

    // change the time label
    root.setTimeSigLabel();

    // enable or disable swing
    root.myGrooveUtils.swingEnabled(root.myGrooveUtils.doesDivisionSupportSwing(newDivision));

    applyGridVisibility();
  }

  root.expandAuthoringViewWhenNecessary = function (numNotesPerMeasure, numberOfMeasures) {
    // set the size of the musicalInput authoring element based on the number of notes
    if (
      numNotesPerMeasure > 16 ||
      (numNotesPerMeasure > 4 && class_number_of_measures > 1) ||
      class_number_of_measures > 2
    ) {
      addOrRemoveKeywordFromClassById('musicalInput', 'expanded', true);
    } else {
      addOrRemoveKeywordFromClassById('musicalInput', 'expanded', false);
    }
  };

  // change the base division to something else.
  // eg  16th to 8ths or   32nds to 8th note triplets
  // need to re-layout the html notes, change any globals and then reinitialize
  var have_shown_mixed_division_message = false;
  function originalChangeDivision(newDivision) {
    var uiStickings = '|';
    var uiHH = '|';
    var uiTom1 = '|';
    var uiTom2 = '|';
    var uiTom3 = '|';
    var uiTom4 = '|';
    var uiSnare = '|';
    var uiKick = '|';
    var uiKick2 = '|';

    if (newDivision == 48 && !have_shown_mixed_division_message) {
      have_shown_mixed_division_message = true;
      alert(
        'The MIXED subdivision allows you to create a combination of triplets and non-triplet notes in one measure.  Set every 3rd note for 16ths and every 6th note for 8th notes'
      );
    }

    var isNewDivisionTriplets = root.myGrooveUtils.isTripletDivision(newDivision);
    var new_notes_per_measure = root.myGrooveUtils.calc_notes_per_measure(
      isNewDivisionTriplets ? 48 : 32,
      class_num_beats_per_measure,
      class_note_value_per_measure
    );

    // check for incompatible odd time signature division   9/8 and 1/4notes for instance or 9/16 and 1/8notes
    if (((newDivision * class_num_beats_per_measure) / class_note_value_per_measure) % 1 != 0) {
      alert(
        '1/' +
          newDivision +
          ' notes are disabled in ' +
          class_num_beats_per_measure +
          '/' +
          class_note_value_per_measure +
          ' time.  This combination would result in a half note.'
      );
      return;
    }
    if (isNewDivisionTriplets && class_note_value_per_measure != 4) {
      alert(
        'Triplets are disabled in ' +
          class_num_beats_per_measure +
          '/' +
          class_note_value_per_measure +
          ' time.  Use x/4 time for triplets.'
      );
      return;
    }

    if (usingTriplets() === isNewDivisionTriplets) {
      // get the encoded notes out of the UI.
      // run through both measures.
      var topIndex = class_notes_per_measure * class_number_of_measures;
      for (var i = 0; i < topIndex; i++) {
        uiStickings += get_sticking_state(i, 'URL');
        uiHH += get_hh_state(i, 'URL');
        uiTom1 += get_tom_state(i, 1, 'URL');
        uiTom2 += get_tom_state(i, 2, 'URL');
        uiTom3 += get_tom_state(i, 3, 'URL');
        uiTom4 += get_tom_state(i, 4, 'URL');
        uiSnare += get_snare_state(i, 'URL');
        uiKick += get_kick_state(i, 'URL');
        uiKick2 += get_kick2_state(i, 'URL');
      }

      // override the hi-hat if we are going to a higher division.
      // otherwise the notes get lost in translation (not enough)
      //if (newDivision > class_notes_per_measure)
      //	uiHH = root.myGrooveUtils.GetDefaultHHGroove(new_notes_per_measure, class_num_beats_per_measure, class_note_value_per_measure, class_number_of_measures);
    } else {
      // changing from or changing to a triplet division
      // triplets don't scale well, so use defaults when we change
      uiStickings = root.myGrooveUtils.GetDefaultStickingsGroove(
        new_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure,
        class_number_of_measures
      );
      uiHH = root.myGrooveUtils.GetDefaultHHGroove(
        new_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure,
        class_number_of_measures
      );
      uiTom1 = root.myGrooveUtils.GetDefaultTom1Groove(
        new_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure,
        class_number_of_measures
      );
      uiTom2 = uiTom3 = uiKick2 = root.myGrooveUtils.GetDefaultTom1Groove(
        new_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure,
        class_number_of_measures
      );
      uiTom4 = root.myGrooveUtils.GetDefaultTom4Groove(
        new_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure,
        class_number_of_measures
      );
      uiSnare = root.myGrooveUtils.GetDefaultSnareGroove(
        new_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure,
        class_number_of_measures
      );
      uiKick = root.myGrooveUtils.GetDefaultKickGroove(
        new_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure,
        class_number_of_measures
      );

      // reset the metronome click, since it has different options
      root.resetMetronomeOptionsMenuOffsetClick();
    }

    root.expandAuthoringViewWhenNecessary(newDivision, class_number_of_measures);

    changeDivisionWithNotes(
      newDivision,
      uiStickings,
      uiHH,
      uiTom1,
      uiTom4,
      uiSnare,
      uiKick,
      uiTom2,
      uiTom3,
      uiKick2
    );

    updateSheetMusic();
  }


  // ---------------------------------------------------------------------------
  // Ben: bar engine — per-bar time signatures, per-beat grid (incl. triplets),
  // bar tools (add/copy/move/clear/delete), play-from-bar and looping bars.
  // Every structural change goes: readBars() -> change the list -> writeBars().
  // ---------------------------------------------------------------------------
  var BAR_INSTRUMENTS = ['Stickings', 'H', 'S', 'K', 'K2', 'T1', 'T2', 'T3', 'T4'];

  function noteChar(inst, idx) {
    switch (inst) {
      case 'Stickings':
        return get_sticking_state(idx, 'URL');
      case 'H':
        return get_hh_state(idx, 'URL');
      case 'S':
        return get_snare_state(idx, 'URL');
      case 'K':
        return get_kick_state(idx, 'URL');
      case 'K2':
        return get_kick2_state(idx, 'URL');
      default:
        return get_tom_state(idx, parseInt(inst.charAt(1), 10), 'URL');
    }
  }

  function baseMeter() {
    return [parseInt(class_num_beats_per_measure, 10), parseInt(class_note_value_per_measure, 10)];
  }

  function meterFor(m) {
    var base = baseMeter();
    var mt = class_measure_meters[m];
    if (mt && barFraction(mt, base[0], base[1]) <= 1.0000001) return [mt[0], mt[1]];
    return base;
  }

  function barFrac(m) {
    var base = baseMeter();
    return barFraction(meterFor(m), base[0], base[1]);
  }

  function usedCells(m) {
    return Math.round(class_notes_per_measure * barFrac(m));
  }

  function metersArrayOrNull() {
    var base = baseMeter();
    var arr = [];
    var mixed = false;
    for (var m = 0; m < class_number_of_measures; m++) {
      arr.push(meterFor(m));
      if (arr[m][0] != base[0] || arr[m][1] != base[1]) mixed = true;
    }
    return mixed ? arr : null;
  }

  // ----- per-beat grid levels -----
  var LEVEL_CELLS = { 4: 1, 8: 2, 16: 4, 32: 8, '8t': 3, '16t': 6 }; // cells per quarter note
  var LEVEL_LABELS = {
    4: '1/4',
    8: '1/8',
    16: '1/16',
    32: '1/32',
    '8t': 'triplets',
    '16t': 'sextuplets',
  };
  var LEVEL_ORDER = ['4', '8', '16', '8t', '16t', '32'];
  var DIV_FOR_CELLS_PER_QUARTER = { 1: 4, 2: 8, 4: 16, 8: 32, 3: 12, 6: 24, 12: 48, 24: 96 }; // 24: 1/32 and triplets

  function cellsPerQuarter() {
    return parseInt(class_time_division, 10) / 4;
  }

  function perBeatSupported() {
    return baseMeter()[1] == 4 && Number.isInteger(cellsPerQuarter());
  }

  function levelFits(level) {
    return Number.isInteger(cellsPerQuarter() / LEVEL_CELLS[level]);
  }

  function defaultLevel() {
    var div = parseInt(class_time_division, 10);
    if (div == 12) return '8t';
    if (div == 24) return '16t';
    if (div == 48 || div == 96) return '16';
    return String(Math.min(div, 16));
  }

  function beatNoteOffsets(m, b) {
    var cpq = cellsPerQuarter();
    var offs = [];
    for (var j = 0; j < cpq; j++) {
      var cell = b * cpq + j;
      if (cell >= usedCells(m)) break;
      var idx = m * class_notes_per_measure + cell;
      for (var k = 0; k < BAR_INSTRUMENTS.length; k++) {
        if (noteChar(BAR_INSTRUMENTS[k], idx) !== '-') {
          offs.push(j);
          break;
        }
      }
    }
    return offs;
  }

  function levelShowsOffsets(level, offs) {
    var step = cellsPerQuarter() / LEVEL_CELLS[level];
    return offs.every((o) => o % step === 0);
  }

  function beatLevel(m, b) {
    var key = m + '-' + b;
    var stored = class_beat_res[key];
    var offs = beatNoteOffsets(m, b);
    if (stored && levelFits(stored) && levelShowsOffsets(stored, offs)) return stored;
    var candidates = [defaultLevel()].concat(LEVEL_ORDER);
    var level = String(parseInt(class_time_division, 10));
    for (var c = 0; c < candidates.length; c++) {
      if (levelFits(candidates[c]) && levelShowsOffsets(candidates[c], offs)) {
        level = candidates[c];
        break;
      }
    }
    class_beat_res[key] = level;
    return level;
  }

  // Drumsheet: the per-beat grid as a string for the link (&Grid=), or null when it is all default
  function beatGridString() {
    var allDefault = true;
    var def = defaultLevel();
    var out = [];
    for (var m = 0; m < class_number_of_measures; m++) {
      var lv = [];
      var n = beatsInBar(m);
      for (var b = 0; b < n; b++) {
        var l = beatLevel(m, b);
        if (l !== def) allDefault = false;
        lv.push(l);
      }
      out.push(lv.join('.'));
    }
    return allDefault ? null : out.join(',');
  }

  function beatsInBar(m) {
    return Math.ceil(usedCells(m) / cellsPerQuarter() - 1e-9);
  }

  // ----- reading / writing the whole grid -----
  function readBars() {
    var bars = [];
    for (var m = 0; m < class_number_of_measures; m++) {
      var bar = {
        meter: meterFor(m),
        div: parseInt(class_time_division, 10),
        notes: {},
        levels: [],
        loop: !!class_loop_bars[m],
      };
      var cells = usedCells(m);
      BAR_INSTRUMENTS.forEach(function (inst) {
        var arr = [];
        for (var j = 0; j < cells; j++) arr.push(noteChar(inst, m * class_notes_per_measure + j));
        bar.notes[inst] = arr;
      });
      if (perBeatSupported()) for (var b = 0; b < beatsInBar(m); b++) bar.levels.push(beatLevel(m, b));
      bars.push(bar);
    }
    return bars;
  }

  function emptyBarLike(bar) {
    var nb = { meter: bar.meter.slice(), div: bar.div, notes: {}, levels: bar.levels.slice(), loop: false };
    BAR_INSTRUMENTS.forEach(function (inst) {
      nb.notes[inst] = bar.notes[inst].map(() => '-');
    });
    return nb;
  }

  function copyBar(bar) {
    var nb = emptyBarLike(bar);
    BAR_INSTRUMENTS.forEach(function (inst) {
      nb.notes[inst] = bar.notes[inst].slice();
    });
    return nb;
  }

  // returns '' on success, otherwise a message why it can't be done
  // fast: the bars only changed order (or notes) on the same grid, so the editor's cards are kept
  // and just get their notes rewritten instead of being built again (much quicker on phones)
  function writeBars(bars, newDiv, fast) {
    newDiv = parseInt(newDiv, 10);
    var meters = bars.map((b) => b.meter);
    var base = chooseBaseMeter(meters);
    var isTriplet = newDiv % 12 === 0;
    if (isTriplet && meters.some((mt) => mt[1] != 4))
      return 'This groove has triplets/sextuplets, and those only work when every bar is in x/4. Set the triplet beats back to 1/16 first.';
    var npm = (newDiv / base[1]) * base[0];
    if (!Number.isInteger(npm)) return 'This grid does not fit the time signature.';
    var strings = {};
    BAR_INSTRUMENTS.forEach((inst) => (strings[inst] = ''));
    for (var m = 0; m < bars.length; m++) {
      var bar = bars[m];
      var cells = (newDiv * bar.meter[0]) / bar.meter[1];
      if (!Number.isInteger(cells))
        return 'Bar ' + (m + 1) + ' (' + bar.meter.join('/') + ') does not fit this grid.';
      for (var k = 0; k < BAR_INSTRUMENTS.length; k++) {
        var inst = BAR_INSTRUMENTS[k];
        var out = new Array(npm).fill('-');
        var src = bar.notes[inst] || [];
        for (var j = 0; j < src.length; j++) {
          if (src[j] === '-' || src[j] === undefined) continue;
          var nj = (j * newDiv) / bar.div;
          if (!Number.isInteger(nj) || nj >= cells)
            return 'Bar ' + (m + 1) + ' has notes that do not fit on that grid.';
          out[nj] = src[j];
        }
        strings[inst] += out.join('');
      }
    }
    // commit
    var sameGrid =
      newDiv == parseInt(class_time_division, 10) && bars.length == class_number_of_measures && npm == class_notes_per_measure &&
      !!document.getElementById('staff-container' + bars.length);
    class_num_beats_per_measure = base[0];
    class_note_value_per_measure = base[1];
    class_number_of_measures = bars.length;
    class_measure_meters = meters.map((mt) => [mt[0], mt[1]]);
    class_beat_res = {};
    class_loop_bars = {};
    bars.forEach(function (bar, m) {
      bar.levels.forEach((lv, b) => (class_beat_res[m + '-' + b] = lv));
      if (bar.loop) class_loop_bars[m] = true;
    });
    if (class_play_from !== null && class_play_from >= bars.length) class_play_from = null;
    if (fast && sameGrid) {
      restoreCardOrder();
      class_sheet_redraw_pending = true;
      try {
        BAR_INSTRUMENTS.forEach(function (inst) {
          setNotesFromURLData(inst, strings[inst], class_number_of_measures);
        });
        applyGridVisibility();
      } finally {
        class_sheet_redraw_pending = false;
      }
      return '';
    }
    root.expandAuthoringViewWhenNecessary(npm, class_number_of_measures);
    class_sheet_redraw_pending = true; // the caller redraws the sheet (and its overlay) right after
    try {
      changeDivisionWithNotes(
        newDiv,
        strings.Stickings,
        strings.H,
        strings.T1,
        strings.T4,
        strings.S,
        strings.K,
        strings.T2,
        strings.T3,
        strings.K2
      );
    } finally {
      class_sheet_redraw_pending = false;
    }
    root.setTimeSigLabel && root.setTimeSigLabel();
    return '';
  }

  function commitBars(bars, newDiv, fast) {
    var err = writeBars(bars, newDiv === undefined ? class_time_division : newDiv, fast);
    if (err) {
      alert(err);
      applyGridVisibility();
      return false;
    }
    root.myGrooveUtils.midiNoteHasChanged();
    updateSheetMusic();
    return true;
  }

  // ----- Drumsheet: fill a bar's hi-hat row with a standard pattern (hi-hat label menu) -----
  // The pattern replaces the bar's hi-hat row. When the grid is too coarse for it (16ths on an
  // 8th grid, straight 8ths on a triplet grid…) the whole groove moves to a finer grid first;
  // the other notes stay exactly where they are.
  var HH_FILL_NOTE = { fill_4: 4, fill_8: 8, fill_16: 16, fill_8t: 12, fill_8_off: 8, fill_8_acc: 8, fill_8_open_and: 8, fill_8_open_last: 8 };
  var GRID_DIVS = [4, 8, 16, 32, 12, 24, 48, 96];

  function rescaleNotes(arr, fromDiv, toDiv, cells) {
    var out = new Array(cells).fill('-');
    arr.forEach(function (c, j) {
      if (c !== '-' && c !== undefined) out[(j * toDiv) / fromDiv] = c;
    });
    return out;
  }

  function fillHiHatBar(m, kind) {
    var noteVal = HH_FILL_NOTE[kind];
    if (!noteVal || m < 0 || m >= class_number_of_measures) return;
    var div = parseInt(class_time_division, 10);
    var newDiv = div;
    if (div % noteVal !== 0) {
      var gcd = function (a, b) {
        return b ? gcd(b, a % b) : a;
      };
      newDiv = (div * noteVal) / gcd(div, noteVal);
      if (GRID_DIVS.indexOf(newDiv) < 0) {
        alert('That pattern does not fit the grid of this groove.');
        return;
      }
    }
    var bars = readBars();
    if (newDiv !== div) {
      bars.forEach(function (bar) {
        var cells = (newDiv * bar.meter[0]) / bar.meter[1];
        BAR_INSTRUMENTS.forEach(function (inst) {
          bar.notes[inst] = rescaleNotes(bar.notes[inst], div, newDiv, cells);
        });
        bar.div = newDiv;
      });
    }
    var bar = bars[m];
    var num = bar.meter[0];
    var den = bar.meter[1];
    var cells = (newDiv * num) / den;
    var step = newDiv / noteVal;
    var eighth = newDiv / 8;
    // a beat: a quarter in x/4, a dotted quarter in 6/8, 9/8, 12/8, otherwise one 8th
    var beat = den == 4 ? newDiv / 4 : den == 8 && num % 3 === 0 && num > 3 ? (3 * newDiv) / 8 : den == 2 ? newDiv / 2 : newDiv / den;
    if (kind == 'fill_4') step = beat;
    var lastEighth = Math.floor((cells - 1) / eighth) * eighth;
    var row = [];
    for (var j = 0; j < cells; j++) {
      var c = '-';
      if (j % step === 0) {
        var onBeat = j % beat === 0;
        c = 'x';
        if (kind == 'fill_8_off' && onBeat) c = '-';
        else if (kind == 'fill_8_acc' && onBeat) c = 'X';
        else if (kind == 'fill_8_open_and' && !onBeat) c = 'o';
        else if (kind == 'fill_8_open_last' && j == lastEighth && !onBeat) c = 'o';
      }
      row.push(c);
    }
    bar.notes.H = row;
    commitBars(bars, newDiv);
  }

  // ----- showing / hiding grid cells -----
  var CELL_ID_PREFIXES = [
    'bg-highlight',
    'sticking',
    'ben-count',
    'hi-hat',
    'tom1-',
    'tom2-',
    'tom3-',
    'tom4-',
    'snare',
    'kick',
    'kickleft',
    'hhfoot',
  ];

  function applyGridVisibility() {
    var npm = class_notes_per_measure;
    var cpq = cellsPerQuarter();
    var perBeat = perBeatSupported();
    for (var m = 0; m < class_number_of_measures; m++) {
      var cells = usedCells(m);
      var levels = {}; // beatLevel reads the beat's notes: once per beat, not once per cell
      var shown = [];
      for (var j = 0; j < npm; j++) {
        var idx = m * npm + j;
        var show = j < cells;
        if (show && perBeat) {
          var bt = Math.floor(j / cpq);
          var level = levels[bt] || (levels[bt] = beatLevel(m, bt));
          show = (j % cpq) % (cpq / LEVEL_CELLS[level]) === 0;
        }
        if (show) shown.push(j);
        for (var p = 0; p < CELL_ID_PREFIXES.length; p++) {
          var el = document.getElementById(CELL_ID_PREFIXES[p] + idx);
          if (el) el.style.display = show ? '' : 'none';
        }
      }
      fillCountRow(m, shown);
      var container = document.getElementById('staff-container' + (m + 1));
      if (!container) continue;
      var spacers = container.querySelectorAll('.space_between_note_groups');
      for (var s = 0; s < spacers.length; s++) {
        var prev = spacers[s].previousElementSibling;
        var num = prev && prev.id ? prev.id.match(/(\d+)$/) : null;
        if (num) spacers[s].style.display = parseInt(num[1], 10) - m * npm + 1 >= cells ? 'none' : '';
      }
      container.classList.toggle('ben-play-from', class_play_from === m);
      container.classList.toggle('ben-looped', !!class_loop_bars[m]);
      renderBarControls(container, m, perBeat);
    }
    // per-bar toms/cymbal/sticking rows; the crash/ride rows copy their cell visibility from the hi-hat row
    renderRideRows();
    if (!class_sheet_redraw_pending) renderSheetOverlay();
    fitBarsToScreen();
    updateTripletMetronomeButtons();
  }

  // the count row above the grid: 1 e & a (straight), 1 & a (triplets), 1 la li & la li (sextuplets)
  var COUNT_WORDS = {
    1: [],
    2: ['&'],
    3: ['&', 'a'],
    4: ['e', '&', 'a'],
    6: ['la', 'li', '&', 'la', 'li'],
    8: ['', 'e', '', '&', '', 'a', ''],
  };
  function fillCountRow(m, shown) {
    var npm = class_notes_per_measure;
    var meter = meterFor(m);
    var perBeat = parseInt(class_time_division, 10) / meter[1]; // cells in one beat of this bar's meter
    if (!(perBeat >= 1) || !Number.isInteger(perBeat)) perBeat = 1;
    var byBeat = {};
    shown.forEach(function (j) {
      var b = Math.floor(j / perBeat);
      (byBeat[b] = byBeat[b] || []).push(j);
    });
    Object.keys(byBeat).forEach(function (b) {
      var js = byBeat[b];
      var words = COUNT_WORDS[js.length] || [];
      js.forEach(function (j, k) {
        var el = document.getElementById('ben-count' + (m * npm + j));
        if (!el) return;
        var t = k === 0 ? String(+b + 1) : words[k - 1] || '';
        if (el.textContent !== t) el.textContent = t;
        el.classList.toggle('ben-count-beat', k === 0);
      });
    });
  }

  // Ben: triplet / sextuplet metronome only makes sense (and only works) on a triplet-based grid
  function updateTripletMetronomeButtons() {
    var trip = root.myGrooveUtils.isTripletDivision(class_time_division);
    ['metronomeTrip', 'metronomeSext'].forEach(function (bid) {
      var b = document.getElementById(bid);
      if (b) b.style.display = trip ? '' : 'none';
    });
    var f = root.class_metronome_frequency;
    if (!trip && (f == 12 || f == 24)) root.setMetronomeFrequency(4);
  }

  // Ben: on phones, shrink the note grid of each bar so a whole bar fits the screen width
  function fitBarsToScreen() {
    // the phone editor (html.ben-pv) hides this grid: no need to measure it (js/phoneViewBridge.js refits on the way back)
    if (document.documentElement.classList.contains('ben-pv')) return;
    var phone = window.innerWidth <= 720;
    applyOneBar();
    for (var mm = 0; mm < class_number_of_measures; mm++) applyBarPart(mm, 1, 0);
    // keep the "+" button after the last bar (it is rendered inside the last bar)
    var plus = document.getElementById('addMeasureButton');
    var mc = document.getElementById('measureContainer');
    if (plus && mc && plus.parentNode !== mc) mc.appendChild(plus);
    var items = [];
    for (var m = 0; m < class_number_of_measures; m++) {
      var card = document.getElementById('staff-container' + (m + 1));
      var grid = card && card.querySelector('.notes-row-container');
      if (grid) items.push({ card: card, grid: grid });
    }
    // 1. reset (writes only)
    if (plus) {
      plus.style.gridRow = String(Math.max(1, class_number_of_measures));
      plus.style.gridColumn = phone ? '' : '1';
    }
    items.forEach(function (it, m) {
      it.card.style.gridRow = phone ? '' : String(m + 1); // explicit rows so the "+" can share the last one
      it.grid.style.zoom = '';
      it.card.style.width = '';
      if (phone) {
        it.card.style.setProperty('--ben-z', 1);
        it.card.style.setProperty('--ben-cell-w', '36px'); // measure at full width
      } else {
        it.card.style.removeProperty('--ben-z');
        it.card.style.removeProperty('--ben-cell-w');
      }
    });
    // 2. measure (reads only: one layout for all bars)
    var room = (mc ? mc.clientWidth : window.innerWidth) - 110;
    items.forEach(function (it) {
      if (!phone) {
        it.want = it.grid.scrollWidth + 28;
        return;
      }
      // measure the grid with a 40px label column, then shrink it to fit
      var rowEl = it.grid.querySelector('.background-highlight-container') || it.grid.querySelector('.hi-hat-container');
      it.natural = (rowEl ? rowEl.scrollWidth : it.grid.scrollWidth) + 6;
      var lab = it.card.querySelector('.notes-row-container .line-labels') || it.card.querySelector('.line-labels');
      it.avail = it.card.clientWidth - 14 - Math.max(38, lab ? lab.offsetWidth : 38);
      it.cells = it.grid.querySelectorAll('.hi-hat-container:not(.ben-ride-container) .hi-hat:not([style*="none"])').length;
    });
    // 3. apply (writes only)
    items.forEach(function (it) {
      if (!phone) {
        // card as wide as its note grid (min. room for the toolbar), so all bars look tidy;
        // in a narrow column (side-by-side layout) the grid shrinks to fit
        var zz = it.want > room ? Math.max(0.6, room / it.want) : 1;
        if (zz < 1) it.grid.style.zoom = zz;
        it.card.style.width = Math.min(Math.max(it.want * zz, 520), Math.max(room, 520)) + 'px';
        return;
      }
      // every bar fits the screen width (no sideways scrolling): the cells get narrower but keep
      // their full height, so they stay easy to tap; only a very long bar shrinks as a whole
      // narrower cells when the bar is too wide; wider ones (up to PHONE_CELL_MAX) when there is room left
      var cw = 36;
      if (it.cells) {
        var other = it.natural - it.cells * 36;
        cw = Math.max(14, Math.min(PHONE_CELL_MAX, Math.floor((it.avail - other) / it.cells)));
      }
      it.card.style.setProperty('--ben-cell-w', cw + 'px');
      var rest = it.natural - it.cells * (36 - cw);
      var z = rest > it.avail ? it.avail / rest : 1;
      it.grid.style.zoom = z;
      it.card.style.setProperty('--ben-z', z);
      it.card.classList.add('ben-fits');
    });
    // one bar on a phone: too many cells for full-size taps → cut the bar into parts (by beats)
    if (oneBarMode()) {
      var cur = items[class_phone_bar];
      var parts = 1;
      if (cur && phone && cur.cells) {
        var other = cur.natural - cur.cells * 36;
        var groups = Math.ceil(usedCells(class_phone_bar) / phoneGroupSize());
        // cells of at least 30px wide; at most one group per part
        while (parts < groups && other + (cur.cells / parts) * 30 > cur.avail) parts *= 2;
        parts = Math.min(parts, groups);
      }
      class_phone_natural_parts = parts;
      // "Full bar": the whole bar at once, with smaller cells
      if (class_phone_fullbar) parts = 1;
      class_phone_parts = parts;
      if (class_phone_part >= parts) class_phone_part = parts - 1;
      if (parts > 1 && cur) {
        applyBarPart(class_phone_bar, parts, class_phone_part);
        cur.card.style.setProperty('--ben-cell-w', '36px');
        cur.grid.style.zoom = '';
        cur.card.style.setProperty('--ben-z', 1);
        var rowEl2 = cur.grid.querySelector('.background-highlight-container') || cur.grid.querySelector('.hi-hat-container');
        var nat2 = (rowEl2 ? rowEl2.scrollWidth : cur.grid.scrollWidth) + 6;
        var cells2 = cur.grid.querySelectorAll('.hi-hat-container:not(.ben-ride-container) .hi-hat:not([style*="none"]):not(.ben-part-off)').length;
        if (cells2) {
          var cw2 = Math.max(14, Math.min(PHONE_CELL_MAX, Math.floor((cur.avail - (nat2 - cells2 * 36)) / cells2)));
          cur.card.style.setProperty('--ben-cell-w', cw2 + 'px');
        }
      }
    } else class_phone_parts = class_phone_natural_parts = 1;
    renderBarNav();
    // phones: whatever still sticks out (a wide label, padding) shrinks the bar a little more
    if (phone)
      items.forEach(function (it) {
        var over = it.card.scrollWidth - it.card.clientWidth;
        if (over <= 1) return;
        var z0 = parseFloat(it.grid.style.zoom) || 1;
        var z1 = z0 * (it.card.clientWidth - 4) / it.card.scrollWidth;
        it.grid.style.zoom = z1;
        it.card.style.setProperty('--ben-z', z1);
      });
    // now that the cards have their final width, put the "+" right after the last one
    var lastBar = document.getElementById('staff-container' + class_number_of_measures);
    if (plus) plus.style.marginLeft = lastBar && !phone ? lastBar.offsetWidth + 16 + 'px' : '';
  }
  window.addEventListener('resize', function () {
    clearTimeout(fitBarsToScreen._t);
    fitBarsToScreen._t = setTimeout(fitBarsToScreen, 150);
  });

  // ----- phones: edit one bar at a time -----
  // The list of bar cards never fits a phone, so a phone shows one bar with ‹ › to move on.
  // When a bar has too many cells for the width, it is cut into parts (beats 1–2 / 3–4) with full-size cells.
  var class_phone_bar = 0; // the bar shown on a phone
  var class_phone_part = 0; // which part of that bar
  var class_phone_parts = 1; // how many parts the shown bar has
  var class_phone_all = false; // "All bars": the normal list of cards
  var class_phone_natural_parts = 1; // how many parts the shown bar would need for full-size cells
  var class_phone_fullbar = false; // "Full bar": never cut the bar, smaller cells instead
  var PHONE_CELL_MAX = 48; // cells grow to use the width, up to this
  try {
    class_phone_fullbar = localStorage.getItem('benPhoneFullBar') === '1';
  } catch (e) {
    /* ignore */
  }
  var PHONE_QUERY = '(max-width: 720px), (max-height: 520px)';

  function onPhone() {
    var mq = window.matchMedia && window.matchMedia(PHONE_QUERY);
    return !!(mq && mq.matches);
  }
  function oneBarMode() {
    return onPhone() && !class_phone_all;
  }

  // cells per part divider: the note groups (one beat, or a dotted quarter in 6/8)
  function phoneGroupSize() {
    return root.myGrooveUtils.noteGroupingSize(class_notes_per_measure, class_num_beats_per_measure, class_note_value_per_measure);
  }

  function barNav() {
    var nav = document.getElementById('benBarNav');
    var mc = document.getElementById('measureContainer');
    if (!nav && mc) {
      nav = document.createElement('div');
      nav.id = 'benBarNav';
      nav.className = 'ben-bar-nav';
      mc.parentNode.insertBefore(nav, mc);
      // swipe left/right over the bar: next/previous
      var sx = null, sy = 0;
      mc.addEventListener('touchstart', function (e) {
        if (!oneBarMode() || e.touches.length !== 1 || e.target.closest('select, .ben-bar-controls')) return (sx = null);
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      mc.addEventListener('touchend', function (e) {
        if (sx === null || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        sx = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) root.phoneStep(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
    return nav;
  }

  // the beats a part of the shown bar covers, e.g. [1, 2] for the first half of a 4/4 bar
  function partBeats(p) {
    var g = Math.ceil(usedCells(class_phone_bar) / phoneGroupSize());
    var per = Math.ceil(g / class_phone_natural_parts);
    return [p * per + 1, Math.min(g, (p + 1) * per)];
  }
  function beatsText(p) {
    var ab = partBeats(p);
    return ab[0] === ab[1] ? 'Beat ' + ab[0] : 'Beats ' + ab[0] + '–' + ab[1];
  }
  // the part the copy button copies to: the next one (from the last part: the one before)
  function copyTargetPart() {
    var from = class_phone_fullbar ? 0 : class_phone_part;
    return from + 1 < class_phone_natural_parts ? from + 1 : from - 1;
  }

  function renderBarNav() {
    var nav = barNav();
    if (!nav) return;
    var phone = onPhone();
    nav.style.display = phone ? '' : 'none';
    document.documentElement.classList.toggle('ben-onebar', oneBarMode());
    if (!phone) return;
    var n = class_number_of_measures;
    var html = '';
    if (class_phone_all) {
      html += '<span class="ben-nav-title">All ' + n + ' bars</span>' +
        '<button type="button" class="ben-nav-all on" onclick="myGrooveWriter.phoneShowAll(false)" title="Edit one bar at a time">One bar</button>';
    } else {
      var first = class_phone_bar === 0 && class_phone_part === 0;
      var last = class_phone_bar === n - 1 && class_phone_part >= class_phone_parts - 1;
      var opts = '';
      for (var m = 0; m < n; m++)
        opts += '<option value="' + m + '"' + (m === class_phone_bar ? ' selected' : '') + '>Bar ' + (m + 1) + ' of ' + n + '</option>';
      html +=
        '<button type="button" class="ben-nav-step" aria-label="Previous" title="Previous" onclick="myGrooveWriter.phoneStep(-1)"' + (first ? ' disabled' : '') + '><i class="fa fa-chevron-left"></i></button>' +
        '<select class="ben-nav-bar" aria-label="Bar" onchange="myGrooveWriter.phoneGoToBar(parseInt(this.value, 10))">' + opts + '</select>' +
        '<button type="button" class="ben-nav-step" aria-label="Next" title="Next" onclick="myGrooveWriter.phoneStep(1)"' + (last ? ' disabled' : '') + '><i class="fa fa-chevron-right"></i></button>' +
        '<button type="button" class="ben-nav-all" onclick="myGrooveWriter.phoneShowAll(true)" title="Show every bar of the groove below each other">All bars</button>';
      if (class_phone_natural_parts > 1) {
        // the whole bar in miniature: the part on screen is highlighted, tap a part to go there
        html += '<div class="ben-nav-map">' + '<div class="ben-map" role="group" aria-label="Parts of this bar">';
        for (var p = 0; p < class_phone_natural_parts; p++) {
          var on = !class_phone_fullbar && p === class_phone_part;
          html += '<button type="button" class="ben-map-part' + (on ? ' on' : '') + '" data-part="' + p + '" aria-pressed="' + on + '" title="Show ' + beatsText(p).toLowerCase() +
            '" onclick="myGrooveWriter.phoneGoToPart(' + p + ')"><span class="ben-map-steps"></span><span class="ben-map-cap">' + beatsText(p) + '</span></button>';
        }
        html += '</div>';
        var tgt = copyTargetPart();
        html += '<button type="button" class="ben-map-btn ben-map-copy" onclick="myGrooveWriter.copyBarPart()" title="Copy ' + beatsText(class_phone_fullbar ? 0 : class_phone_part).toLowerCase() +
          ' onto ' + beatsText(tgt).toLowerCase() + '"><i class="fa fa-clone"></i> to ' + partBeats(tgt).join('–').replace(/^(\d+)–\1$/, '$1') + '</button>';
        html += '<button type="button" class="ben-map-btn ben-map-full' + (class_phone_fullbar ? ' on' : '') + '" aria-pressed="' + class_phone_fullbar +
          '" onclick="myGrooveWriter.phoneFullBar(' + !class_phone_fullbar + ')" title="' +
          (class_phone_fullbar ? 'Cut the bar in parts with bigger cells' : 'Show the whole bar at once, with smaller cells') + '">' +
          (class_phone_fullbar ? '<i class="fa fa-columns"></i> Split' : '<i class="fa fa-arrows-h"></i> Full bar') + '</button>';
        html += '</div>';
      }
    }
    nav.innerHTML = html;
    renderMiniMap();
  }

  // the steps in the mini-map: a dot per cell, filled when something plays there; the cell being played lights up
  var NOTE_INSTRUMENTS = ['H', 'S', 'K', 'K2', 'T1', 'T2', 'T3', 'T4'];
  function renderMiniMap() {
    var nav = document.getElementById('benBarNav');
    var parts = nav && nav.querySelectorAll('.ben-map-part');
    if (!parts || !parts.length) return;
    var m = class_phone_bar;
    var npm = class_notes_per_measure;
    var gs = phoneGroupSize();
    var per = Math.ceil(Math.ceil(usedCells(m) / gs) / class_phone_natural_parts) * gs;
    var cells = usedCells(m);
    parts.forEach(function (btn, p) {
      var html = '';
      for (var j = p * per; j < Math.min(cells, (p + 1) * per); j++) {
        var idx = m * npm + j;
        var hh = document.getElementById('hi-hat' + idx);
        if (hh && hh.style.display === 'none') continue;
        if (j > p * per && j % gs === 0) html += '<i class="ben-map-gap"></i>';
        var has = NOTE_INSTRUMENTS.some(function (inst) {
          var c = noteChar(inst, idx);
          return c && c !== '-';
        });
        html += '<i class="ben-map-step' + (has ? ' has' : '') + (idx === class_map_playing ? ' play' : '') + '" data-i="' + idx + '"></i>';
      }
      var steps = btn.querySelector('.ben-map-steps');
      if (steps.innerHTML !== html) steps.innerHTML = html;
    });
  }

  // during playback: light up the playing cell in the mini-map, and show the part of the bar that plays
  var class_map_playing = -1;
  function phonePlayhead(idx) {
    if (idx === class_map_playing) return;
    var nav = document.getElementById('benBarNav');
    if (nav) {
      var old = nav.querySelector('.ben-map-step.play');
      if (old) old.classList.remove('play');
      var now = idx >= 0 ? nav.querySelector('.ben-map-step[data-i="' + idx + '"]') : null;
      if (now) now.classList.add('play');
    }
    class_map_playing = idx;
    if (idx < 0 || !oneBarMode() || class_phone_parts < 2 || !class_follow_on || class_follow_paused) return;
    var m = Math.floor(idx / class_notes_per_measure);
    if (m !== class_phone_bar) return;
    var gs = phoneGroupSize();
    var per = Math.ceil(Math.ceil(usedCells(m) / gs) / class_phone_parts) * gs;
    var part = Math.min(class_phone_parts - 1, Math.floor((idx % class_notes_per_measure) / per));
    if (part !== class_phone_part) root.phoneGoToBar(m, part);
  }

  root.phoneGoToPart = function (p) {
    if (class_phone_fullbar) {
      class_phone_fullbar = false;
      saveFullBar();
    }
    root.phoneGoToBar(class_phone_bar, p);
  };
  function saveFullBar() {
    try {
      localStorage.setItem('benPhoneFullBar', class_phone_fullbar ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
  }
  root.phoneFullBar = function (on) {
    class_phone_fullbar = !!on;
    saveFullBar();
    root.phoneGoToBar(class_phone_bar, on ? 0 : class_phone_part);
  };

  // copy the part on screen (beats 1–2) onto the next part (beats 3–4) of the same bar, grid and all
  root.copyBarPart = function () {
    if (class_phone_natural_parts < 2) return;
    var m = class_phone_bar;
    var from = class_phone_fullbar ? 0 : class_phone_part;
    var to = copyTargetPart();
    var gs = phoneGroupSize();
    var per = Math.ceil(Math.ceil(usedCells(m) / gs) / class_phone_natural_parts) * gs;
    var cells = usedCells(m);
    var bars = readBars();
    var bar = bars[m];
    var len = Math.min(per, cells - from * per, cells - to * per);
    BAR_INSTRUMENTS.forEach(function (inst) {
      for (var k = 0; k < len; k++) bar.notes[inst][to * per + k] = bar.notes[inst][from * per + k];
    });
    // the beats keep their own grid (1/16, triplets…): take the grid of the copied beats along
    var cpq = cellsPerQuarter();
    if (bar.levels.length && Number.isInteger(per / cpq))
      for (var b = 0; b < len / cpq; b++) {
        var sb = (from * per) / cpq + b, tb = (to * per) / cpq + b;
        if (bar.levels[sb] !== undefined && tb < bar.levels.length) bar.levels[tb] = bar.levels[sb];
      }
    class_bar_stash = {};
    if (commitBars(bars, undefined, true) && !class_phone_fullbar) root.phoneGoToBar(m, to);
  };

  // show only the chosen bar (and the chosen part of it)
  function applyOneBar() {
    var one = oneBarMode();
    if (class_phone_bar >= class_number_of_measures) class_phone_bar = class_number_of_measures - 1;
    if (class_phone_bar < 0) class_phone_bar = 0;
    for (var m = 0; m < class_number_of_measures; m++) {
      var card = document.getElementById('staff-container' + (m + 1));
      if (card) card.classList.toggle('ben-bar-hidden', one && m !== class_phone_bar);
    }
    var plus = document.getElementById('addMeasureButton');
    if (plus) plus.classList.toggle('ben-bar-hidden', one && class_phone_bar !== class_number_of_measures - 1);
  }

  // hide the cells of a bar that are not in part `part` of `parts` (parts = 1 shows them all)
  function applyBarPart(m, parts, part) {
    var card = document.getElementById('staff-container' + (m + 1));
    if (!card) return;
    var npm = class_notes_per_measure;
    var gs = phoneGroupSize();
    var per = Math.ceil(Math.ceil(usedCells(m) / gs) / parts);
    var from = part * per * gs, to = (part + 1) * per * gs; // cells [from, to) of this bar
    var inPart = function (j) {
      return parts <= 1 || (j >= from && j < to);
    };
    card.querySelectorAll('.opening_note_space').forEach(function (open) {
      var kids = open.parentNode.children;
      var prev = -1;
      for (var k = 0; k < kids.length; k++) {
        var el = kids[k];
        var num = el.id ? el.id.match(/(\d+)$/) : null;
        if (num) {
          prev = parseInt(num[1], 10) - m * npm;
          el.classList.toggle('ben-part-off', !inPart(prev));
        } else if (el.classList.contains('space_between_note_groups')) {
          // a gap between two shown cells stays; the gap at the edge of a part goes
          el.classList.toggle('ben-part-off', !(inPart(prev) && inPart(prev + 1)));
        }
      }
    });
    card.classList.toggle('ben-in-parts', parts > 1);
  }

  root.phoneGoToBar = function (m, part) {
    class_phone_bar = Math.max(0, Math.min(class_number_of_measures - 1, m));
    class_phone_part = part || 0;
    fitBarsToScreen();
  };

  // ‹ ›: the next part of this bar, then the next bar
  root.phoneStep = function (dir) {
    var p = class_phone_part + dir;
    if (p >= 0 && p < class_phone_parts) return root.phoneGoToBar(class_phone_bar, p);
    var m = class_phone_bar + dir;
    if (m < 0 || m >= class_number_of_measures) return;
    // going back lands on the last part of the bar before (worked out when it is shown)
    root.phoneGoToBar(m, dir < 0 ? 99 : 0);
  };

  root.phoneShowAll = function (all) {
    class_phone_all = !!all;
    fitBarsToScreen();
    var nav = document.getElementById('benBarNav');
    if (nav) nav.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  // a bar picked on the sheet (or followed during playback) becomes the one shown
  function phoneShowBar(m) {
    if (!oneBarMode() || m === class_phone_bar) return false;
    root.phoneGoToBar(m, 0);
    return true;
  }

  function selectHTML(onchange, options, current) {
    var html = '<select onchange="' + onchange + '">';
    options.forEach(function (o) {
      html +=
        '<option value="' + o[0] + '"' + (String(o[0]) == String(current) ? ' selected' : '') + '>' + o[1] + '</option>';
    });
    return html + '</select>';
  }

  function renderBarControls(container, m, perBeat) {
    var bar = container.querySelector('.ben-bar-controls');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'ben-bar-controls';
      container.insertBefore(bar, container.firstChild);
    }
    var meter = meterFor(m);
    var tops = [];
    for (var t = 1; t <= 16; t++) tops.push([t, t]);
    var html =
      '<span class="ben-bar-label ben-bar-grip" data-bar="' + m + '" title="Drag to move this bar">' +
      '<i class="fa fa-bars"></i> Bar ' + (m + 1) + '</span>';
    html +=
      '<span class="ben-meter" title="Time signature of this bar">' +
      selectHTML('myGrooveWriter.setBarMeter(' + m + ', this.value, null)', tops, meter[0]) +
      '/' +
      selectHTML(
        'myGrooveWriter.setBarMeter(' + m + ', null, this.value)',
        [
          [2, 2],
          [4, 4],
          [8, 8],
          [16, 16],
        ],
        meter[1]
      ) +
      '</span>';
    if (perBeat) {
      // phones: the grid choices fold away behind "Grid ▾" (they take three lines there)
      html +=
        '<button type="button" class="ben-grid-toggle' + (class_grid_open[m] ? ' on' : '') + '" aria-expanded="' + !!class_grid_open[m] +
        '" onclick="myGrooveWriter.toggleBarGrid(' + m + ')">Grid <i class="fa fa-caret-' + (class_grid_open[m] ? 'up' : 'down') + '"></i></button>';
      var levelOptions = LEVEL_ORDER.map((l) => [l, LEVEL_LABELS[l]]);
      html +=
        '<label class="ben-beat ben-all-beats" title="Set every beat of this bar">all ' +
        selectHTML('myGrooveWriter.setAllBeats(' + m + ', this.value)', [['', '…']].concat(levelOptions), '') +
        '</label>';
      for (var b = 0; b < beatsInBar(m); b++) {
        html +=
          '<label class="ben-beat" title="Grid for beat ' + (b + 1) + '">' + (b + 1) + ' ' +
          selectHTML('myGrooveWriter.setBeatResolution(' + m + ',' + b + ', this.value)', levelOptions, beatLevel(m, b)) +
          '</label>';
      }
    }
    html += barRowButtonsHTML(m);
    // icon buttons with a short label (the label shows on phones, where there is no hover tooltip)
    var tool = function (title, icon, label, onclick, extra) {
      return '<button type="button" title="' + title + '" onclick="' + onclick + '"' + (extra || '') + '><i class="fa ' + icon + '"></i><span class="ben-tool-lbl">' + label + '</span></button>';
    };
    html += '<span class="ben-tools">';
    html += tool('Play from this bar', 'fa-play', 'Play', 'myGrooveWriter.playFromBar(' + m + ')', class_play_from === m ? ' class="on"' : '');
    html += tool('Loop this bar (select several bars to loop them together)', 'fa-repeat', 'Loop', 'myGrooveWriter.toggleLoopBar(' + m + ')', class_loop_bars[m] ? ' class="on"' : '');
    html += tool('Move bar left', 'fa-arrow-left', 'Left', 'myGrooveWriter.moveBar(' + m + ',-1)', ' class="ben-tool-arrow"' + (m === 0 ? ' disabled' : ''));
    html += tool('Move bar right', 'fa-arrow-right', 'Right', 'myGrooveWriter.moveBar(' + m + ',1)', ' class="ben-tool-arrow"' + (m === class_number_of_measures - 1 ? ' disabled' : ''));
    // phones: the arrows looked like "go to beats 3–4"; one Move button with a small menu instead
    html += tool('Move this bar earlier or later in the groove', 'fa-arrows-h', 'Move', 'myGrooveWriter.moveBarMenu(event,' + m + ')', ' class="ben-tool-move"' + (class_number_of_measures < 2 ? ' disabled' : ''));
    html += tool('Insert an empty bar after this one', 'fa-plus-square-o', 'Insert', 'myGrooveWriter.insertEmptyBar(' + m + ')');
    html += tool('Duplicate this bar (the copy goes right after it)', 'fa-clone', 'Copy', 'myGrooveWriter.duplicateBar(' + m + ')');
    html += tool('Clear this bar (empties its notes, the bar stays)', 'fa-eraser', 'Clear', 'myGrooveWriter.clearBar(' + m + ')');
    if (class_number_of_measures > 1)
      html += tool('Delete this bar', 'fa-trash', 'Delete', 'myGrooveWriter.deleteBar(' + m + ')', ' class="ben-tool-del"');
    html += '</span>';
    bar.innerHTML = html;
    bar.classList.toggle('ben-grid-open', !!class_grid_open[m]);
    // icon-only buttons: screen readers read the tooltip
    bar.querySelectorAll('button[title]').forEach((b) => b.setAttribute('aria-label', b.title));
  }

  // touch screens: hold a toolbar button to see what it does (instead of a hover tooltip)
  (function () {
    var timer = 0, tip = null, held = null;
    function hide() {
      clearTimeout(timer);
      if (tip) tip.remove();
      tip = null;
    }
    document.addEventListener('touchstart', function (e) {
      var b = e.target.closest && e.target.closest('.ben-tools button[title], .ben-nav-map button[title], .ben-bar-nav button[title]');
      hide();
      held = null;
      if (!b || e.touches.length !== 1) return;
      timer = setTimeout(function () {
        held = b;
        tip = document.createElement('div');
        tip.className = 'ben-hold-tip';
        tip.textContent = b.title;
        document.body.appendChild(tip);
        var R = b.getBoundingClientRect();
        var w = tip.offsetWidth;
        tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, R.left + R.width / 2 - w / 2)) + 'px';
        tip.style.top = Math.max(8, R.top - tip.offsetHeight - 8) + 'px';
      }, 450);
    }, { passive: true });
    ['touchend', 'touchcancel', 'touchmove', 'scroll'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        clearTimeout(timer);
        if (tip) setTimeout(hide, ev === 'touchend' ? 1200 : 0);
      }, { passive: true, capture: true });
    });
    // a hold only explains the button: it does not also press it
    document.addEventListener('click', function (e) {
      if (held && e.target.closest && e.target.closest('button') === held) {
        e.preventDefault();
        e.stopPropagation();
      }
      held = null;
    }, true);
    document.addEventListener('contextmenu', function (e) {
      if (e.target.closest && e.target.closest('.ben-tools button, .ben-nav-map button')) e.preventDefault();
    });
  })();
  // which bars show their grid choices on a phone (bar index → true)
  var class_grid_open = {};
  root.toggleBarGrid = function (m) {
    class_grid_open[m] = !class_grid_open[m];
    var card = document.getElementById('staff-container' + (m + 1));
    var bar = card && card.querySelector('.ben-bar-controls');
    if (!bar) return;
    bar.classList.toggle('ben-grid-open', !!class_grid_open[m]);
    var b = bar.querySelector('.ben-grid-toggle');
    if (b) {
      b.classList.toggle('on', !!class_grid_open[m]);
      b.setAttribute('aria-expanded', String(!!class_grid_open[m]));
      b.innerHTML = 'Grid <i class="fa fa-caret-' + (class_grid_open[m] ? 'up' : 'down') + '"></i>';
    }
  };

  // ----- public actions -----
  // left-hand subdivision buttons: keep every note when it fits the new grid
  root.changeDivision = function (newDivision) {
    var bars = readBars();
    bars.forEach((bar) => (bar.levels = []));
    var err = writeBars(bars, newDivision);
    if (!err) {
      root.myGrooveUtils.midiNoteHasChanged();
      updateSheetMusic();
      return;
    }
    if (
      !confirm(
        'Not every note fits on the new grid (' + err + ')\nSwitch anyway? Notes that do not fit will be lost.'
      )
    )
      return;
    originalChangeDivision(newDivision);
  };

  root.setBarMeter = function (m, top, bottom) {
    var bars = readBars();
    var meter = bars[m].meter.slice();
    if (top) meter[0] = parseInt(top, 10);
    if (bottom) meter[1] = parseInt(bottom, 10);
    var oldCells = bars[m].notes.H.length;
    bars[m].meter = meter;
    var newCells = (bars[m].div * meter[0]) / meter[1];
    // remember notes that a shorter bar cuts off, so making it longer again brings them back
    var stash = class_bar_stash[m];
    if (stash && stash.div != bars[m].div) stash = null;
    var full = {};
    BAR_INSTRUMENTS.forEach(function (inst) {
      var cur = bars[m].notes[inst].slice();
      var old = stash ? stash.notes[inst] : [];
      for (var j = cur.length; j < old.length; j++) cur.push(old[j]);
      full[inst] = cur;
    });
    class_bar_stash[m] = { div: bars[m].div, notes: full };
    BAR_INSTRUMENTS.forEach(function (inst) {
      var arr = full[inst].slice(0, Math.floor(newCells));
      while (arr.length < newCells) arr.push('-');
      bars[m].notes[inst] = arr;
    });
    // keep the grid of the beats that still exist
    bars[m].levels = (bars[m].levels || []).slice();
    var div = parseInt(class_time_division, 10);
    if (!Number.isInteger(newCells) && newCells !== oldCells) {
      // e.g. 7/8 on a 1/4-note grid: go to a finer grid
      div = Math.max(div, 16);
    }
    commitBars(bars, div);
  };

  // Ben: clear the notes of one beat that do not sit on the given grid level
  function dropBeatNotes(bar, b, level, cpq) {
    var step = cpq / LEVEL_CELLS[level];
    var dropped = 0;
    for (var j = 0; j < cpq; j++) {
      var cell = b * cpq + j;
      if (cell >= bar.notes.H.length) break;
      if (Number.isInteger(j / step)) continue;
      BAR_INSTRUMENTS.forEach(function (inst) {
        if (bar.notes[inst][cell] !== '-' && bar.notes[inst][cell] !== undefined) {
          dropped++;
          bar.notes[inst][cell] = '-';
        }
      });
    }
    return dropped;
  }

  root.setBeatResolution = function (m, b, level) {
    var cur = beatLevel(m, b);
    if (level == cur) return;
    var offs = beatNoteOffsets(m, b);
    var cpq = cellsPerQuarter();
    var allFit = offs.every((o) => Number.isInteger((o * LEVEL_CELLS[level]) / cpq));
    if (allFit && levelFits(level)) {
      class_beat_res[m + '-' + b] = level;
      applyGridVisibility();
      return;
    }
    // a different base grid is needed for the whole groove
    // notes that do not fit the new grid are removed (Undo brings them back)
    var bars = readBars();
    dropBeatNotes(bars[m], b, level, cpq);
    bars[m].levels[b] = level;
    commitBars(bars, divisionForBars(bars));
  };

  // the division that holds every beat's level: 1/32 with triplets or sextuplets gives 96
  function divisionForBars(bars) {
    var gcd = (x, y) => (y ? gcd(y, x % y) : x);
    var lcm = 1;
    bars.forEach(function (bar) {
      bar.levels.forEach(function (lv) {
        // a beat that fits no level (an old "mixed" link) is stored as the division itself
        var c = LEVEL_CELLS[lv] || parseInt(lv, 10) / 4;
        lcm = (lcm * c) / gcd(lcm, c);
      });
    });
    return DIV_FOR_CELLS_PER_QUARTER[lcm];
  }

  // Ben: one grid for every beat of a bar (scope = bar index) or of the whole groove (scope = 'all')
  var DIV_FOR_LEVEL = { 4: 4, 8: 8, 16: 16, 32: 32, '8t': 12, '16t': 24 };
  root.setAllBeats = function (scope, level) {
    if (!level || !LEVEL_CELLS[level]) return;
    if (!perBeatSupported()) {
      // x/8-based grooves have no per-beat grid: switch the whole groove like the old left bar did
      originalChangeDivision(DIV_FOR_LEVEL[level]);
      return;
    }
    var bars = readBars();
    var cpq = cellsPerQuarter();
    var step = cpq / LEVEL_CELLS[level]; // may be fractional when the grid must get finer
    var dropped = 0;
    bars.forEach(function (bar, m) {
      if (scope !== 'all' && scope !== m) return;
      for (var b = 0; b < bar.levels.length; b++) {
        for (var j = 0; j < cpq; j++) {
          var cell = b * cpq + j;
          if (cell >= bar.notes.H.length) break;
          if (Number.isInteger(j / step)) continue;
          BAR_INSTRUMENTS.forEach(function (inst) {
            if (bar.notes[inst][cell] !== '-' && bar.notes[inst][cell] !== undefined) {
              if (inst !== 'Stickings') dropped++;
              bar.notes[inst][cell] = '-';
            }
          });
        }
        bar.levels[b] = level;
      }
    });
    class_bar_stash = {};
    commitBars(bars, divisionForBars(bars));
  };

  root.addBar = function (mode) {
    class_bar_stash = {};
    closeAddBarMenu();
    var bars = readBars();
    var last = bars[bars.length - 1];
    bars.push(mode == 'copy' ? copyBar(last) : emptyBarLike(last));
    if (commitBars(bars)) {
      var el = document.getElementById('staff-container' + bars.length);
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  root.duplicateBar = function (m) {
    class_bar_stash = {};
    var bars = readBars();
    bars.splice(m + 1, 0, copyBar(bars[m]));
    commitBars(bars);
  };

  root.insertEmptyBar = function (m) {
    class_bar_stash = {};
    var bars = readBars();
    bars.splice(m + 1, 0, emptyBarLike(bars[m]));
    if (commitBars(bars)) {
      var el = document.getElementById('staff-container' + (m + 2));
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  root.clearBar = function (m) {
    class_bar_stash = {};
    var bars = readBars();
    bars[m] = emptyBarLike(bars[m]);
    bars[m].loop = !!class_loop_bars[m];
    commitBars(bars);
  };

  // Drumsheet: CLEAR ALL starts over with one empty bar (in the time signature of the first bar).
  // Undo brings everything back.
  root.clearAllNotes = function () {
    class_bar_stash = {};
    var bars = readBars();
    var one = emptyBarLike(bars[0]);
    one.loop = false;
    class_loop_bars = {};
    class_play_from = null;
    commitBars([one]);
  };

  // a short note at the bottom of the screen with an Undo button (after Clear all)
  function showUndoToast(text) {
    var t = document.getElementById('benUndoToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'benUndoToast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.innerHTML = '<span></span><button type="button"><i class="fa fa-undo"></i> Undo</button>';
    t.firstChild.textContent = text;
    t.querySelector('button').onclick = function () {
      root.undoCommand();
      t.classList.remove('on');
    };
    t.classList.add('on');
    clearTimeout(showUndoToast._t);
    showUndoToast._t = setTimeout(function () {
      t.classList.remove('on');
    }, 7000);
  }

  // the Clear all button asks first: a second tap within a few seconds clears
  root.clearAllAsk = function (btn) {
    var label = btn && btn.querySelector('.bottomButtonLabel');
    if (btn && btn.classList.contains('ben-confirm')) {
      clearTimeout(btn._benT);
      btn.classList.remove('ben-confirm');
      btn.removeAttribute('aria-label');
      if (label) label.textContent = 'CLEAR ALL';
      root.clearAllNotes();
      showUndoToast('All notes cleared');
      return;
    }
    if (!btn) return root.clearAllNotes();
    btn.classList.add('ben-confirm');
    if (label) label.textContent = 'TAP AGAIN';
    btn.setAttribute('aria-label', 'Tap again to clear every note');
    btn._benT = setTimeout(function () {
      btn.classList.remove('ben-confirm');
      if (label) label.textContent = 'CLEAR ALL';
    }, 3000);
  };

  root.deleteBar = function (m) {
    class_bar_stash = {};
    var bars = readBars();
    if (bars.length < 2) return root.clearBar(m);
    bars.splice(m, 1);
    if (class_play_from !== null) class_play_from = class_play_from > m ? class_play_from - 1 : class_play_from === m ? null : class_play_from;
    commitBars(bars);
  };

  root.moveBar = function (m, dir) {
    class_bar_stash = {};
    var bars = readBars();
    var to = m + dir;
    if (to < 0 || to >= bars.length) return;
    var tmp = bars[m];
    bars[m] = bars[to];
    bars[to] = tmp;
    if (class_play_from === m) class_play_from = to;
    else if (class_play_from === to) class_play_from = m;
    commitBars(bars);
  };

  // Ben: move bar `from` so it lands in front of bar `slot` (slot = number of bars: at the end).
  // Loop marks and the play-from cursor travel with their bar.
  root.moveBarTo = function (from, slot) {
    var n = class_number_of_measures;
    if (from < 0 || from >= n || slot < 0 || slot > n || slot === from || slot === from + 1) return false;
    class_bar_stash = {};
    var bars = readBars();
    var oldPlayFrom = class_play_from;
    if (class_play_from !== null && bars[class_play_from]) bars[class_play_from]._playFrom = true;
    var moved = bars.splice(from, 1)[0];
    var to = slot > from ? slot - 1 : slot;
    bars.splice(to, 0, moved);
    var pf = bars.findIndex((b) => b._playFrom);
    class_play_from = pf >= 0 ? pf : null;
    if (!commitBars(bars, undefined, true)) {
      class_play_from = oldPlayFrom;
      return false;
    }
    var card = document.getElementById('staff-container' + (to + 1));
    if (card) {
      card.classList.remove('ben-flash');
      void card.offsetWidth; // restart the animation
      card.classList.add('ben-flash');
    }
    return true;
  };

  // ----- editor: drag a bar card by its "Bar N" label -----
  var class_bar_drag = null;

  // a see-through copy of what is being dragged (ids removed so it never clashes with the real bar)
  var DRAG_GHOST_SCALE = 0.6;
  function makeDragGhost(src, w, h) {
    var ghost = document.createElement('div');
    ghost.className = 'ben-drag-ghost';
    var copy = src.cloneNode(true);
    [copy].concat(Array.prototype.slice.call(copy.querySelectorAll('[id]'))).forEach((el) => el.removeAttribute('id'));
    copy.classList.remove('ben-dragging', 'ben-flash');
    copy.style.width = w + 'px';
    copy.style.margin = '0';
    ghost.appendChild(copy);
    ghost.style.width = w + 'px';
    ghost.style.height = h + 'px';
    ghost._scale = DRAG_GHOST_SCALE;
    document.body.appendChild(ghost);
    return ghost;
  }
  function moveDragGhost(ghost, x, y) {
    if (!ghost) return;
    ghost.style.transform =
      'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)' + (ghost._scale && ghost._scale !== 1 ? ' scale(' + ghost._scale + ')' : '');
  }

  // phones: a light stand-in for the bar (its label + a tiny picture of its notes) instead of a full copy
  function makeMiniGhost(m) {
    var ghost = document.createElement('div');
    ghost.className = 'ben-drag-ghost ben-mini-ghost';
    var label = document.createElement('div');
    label.className = 'ben-mini-ghost-label';
    label.innerHTML = '<i class="fa fa-bars"></i> Bar ' + (m + 1);
    ghost.appendChild(label);
    var rows = ['H', 'S', 'K'].concat(['K2', 'T1', 'T2', 'T3', 'T4'].filter(function (inst) {
      for (var j = 0; j < usedCells(m); j++) if (noteChar(inst, m * class_notes_per_measure + j) !== '-') return true;
      return false;
    }));
    var cells = usedCells(m);
    var cw = Math.max(3, Math.min(9, Math.floor(150 / Math.max(1, cells))));
    var canvas = document.createElement('canvas');
    var dpr = window.devicePixelRatio || 1;
    var w = cells * cw;
    var h = rows.length * 7;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    var ink = getComputedStyle(document.documentElement).getPropertyValue('--ben-ink').trim() || '#111827';
    rows.forEach(function (inst, r) {
      for (var j = 0; j < cells; j++) {
        var on = noteChar(inst, m * class_notes_per_measure + j) !== '-';
        ctx.globalAlpha = on ? 0.9 : 0.15;
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(j * cw + cw / 2, r * 7 + 3.5, on ? Math.min(2.6, cw / 2 - 0.3) : 1, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ghost.appendChild(canvas);
    document.body.appendChild(ghost);
    return ghost;
  }

  function scrollParentOf(el) {
    for (var p = el && el.parentElement; p; p = p.parentElement) {
      var oy = getComputedStyle(p).overflowY;
      if ((oy == 'auto' || oy == 'scroll') && p.scrollHeight > p.clientHeight) return p;
    }
    return document.scrollingElement || document.documentElement;
  }

  // where the dragged bar would land: {slot, card, after}
  function barDropSlot(x, y) {
    var best = null;
    var bestDist = Infinity;
    for (var m = 0; m < class_number_of_measures; m++) {
      var card = document.getElementById('staff-container' + (m + 1));
      if (!card) continue;
      var r = card.getBoundingClientRect();
      var dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      var dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      var d = dy * 4 + dx;
      if (d < bestDist) {
        bestDist = d;
        best = { m: m, card: card, rect: r };
      }
    }
    if (!best) return null;
    var after = y > best.rect.top + best.rect.height / 2;
    return { slot: best.m + (after ? 1 : 0), rect: best.rect, after: after };
  }

  function barDragUpdate() {
    var d = class_bar_drag;
    if (!d || !d.active) return;
    var t = barDropSlot(d.x, d.y);
    var noop = !t || t.slot === d.from || t.slot === d.from + 1;
    d.slot = noop ? null : t.slot;
    if (noop) {
      d.line.style.display = 'none';
      return;
    }
    var r = t.rect;
    d.line.style.display = '';
    d.line.style.left = r.left + 'px';
    d.line.style.width = r.width + 'px';
    d.line.style.top = (t.after ? r.bottom + 5 : r.top - 7) + 'px';
  }

  function barDragEnd(drop) {
    var d = class_bar_drag;
    class_bar_drag = null;
    document.removeEventListener('pointermove', barDragMove);
    document.removeEventListener('pointerup', barDragUp);
    document.removeEventListener('pointercancel', barDragCancel);
    if (!d) return;
    clearInterval(d.timer);
    if (d.line) d.line.remove();
    if (d.ghost) d.ghost.remove();
    if (d.card) d.card.classList.remove('ben-dragging');
    document.documentElement.classList.remove('ben-bar-dragging');
    if (drop && d.active && d.slot !== null) {
      // show the new order at once (just moving the cards), then rebuild everything after that frame is on screen
      previewBarOrder(d.from, d.slot);
      afterPaint(function () {
        root.moveBarTo(d.from, d.slot);
      });
    }
  }

  // run heavy work only after the browser has painted what the user just did
  function afterPaint(fn) {
    requestAnimationFrame(function () {
      setTimeout(fn, 0);
    });
  }

  // undo previewBarOrder: cards back in id order (their notes are then rewritten in place)
  function restoreCardOrder() {
    var mc = document.getElementById('measureContainer');
    var plus = document.getElementById('addMeasureButton');
    if (!mc) return;
    for (var m = 0; m < class_number_of_measures; m++) {
      var c = document.getElementById('staff-container' + (m + 1));
      if (c && c.parentNode === mc) mc.insertBefore(c, plus && plus.parentNode === mc ? plus : null);
    }
  }

  // cheap stand-in for a move: put the bar cards in their new order (the real rebuild follows)
  function previewBarOrder(from, slot) {
    var mc = document.getElementById('measureContainer');
    if (!mc) return;
    var cards = [];
    for (var m = 0; m < class_number_of_measures; m++) {
      var c = document.getElementById('staff-container' + (m + 1));
      if (!c || c.parentNode !== mc) return;
      cards.push(c);
    }
    var moved = cards.splice(from, 1)[0];
    cards.splice(slot > from ? slot - 1 : slot, 0, moved);
    var plus = document.getElementById('addMeasureButton');
    var phone = window.innerWidth <= 720;
    cards.forEach(function (c, i) {
      mc.insertBefore(c, plus && plus.parentNode === mc ? plus : null);
      if (!phone) c.style.gridRow = String(i + 1);
    });
  }

  function barDragMove(e) {
    var d = class_bar_drag;
    if (!d) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.active) {
      if (Math.abs(d.x - d.sx) + Math.abs(d.y - d.sy) < 6) return;
      barDragActivate(d);
    }
    e.preventDefault();
    moveDragGhost(d.ghost, d.x - d.gx, d.y - d.gy);
    barDragUpdate();
  }

  function barDragActivate(d) {
    if (d.active) return;
    d.active = true;
    try {
      window.getSelection().removeAllRanges();
    } catch (err) {
      /* ignore */
    }
    d.card = document.getElementById('staff-container' + (d.from + 1));
    if (d.card) {
      // a see-through copy of the bar follows the pointer (on touch screens a light mini version)
      var cr = d.card.getBoundingClientRect();
      if (d.touch) {
        d.ghost = makeMiniGhost(d.from);
        d.gx = 24;
        d.gy = 18;
      } else {
        d.ghost = makeDragGhost(d.card, cr.width, cr.height);
        d.gx = Math.min(Math.max(d.sx - cr.left, 0), cr.width) * DRAG_GHOST_SCALE;
        d.gy = Math.min(Math.max(d.sy - cr.top, 0), cr.height) * DRAG_GHOST_SCALE;
      }
      moveDragGhost(d.ghost, d.x - d.gx, d.y - d.gy);
      d.card.classList.add('ben-dragging');
    }
    document.documentElement.classList.add('ben-bar-dragging');
    d.line = document.createElement('div');
    d.line.className = 'ben-bar-drop-line';
    document.body.appendChild(d.line);
    d.scroller = scrollParentOf(d.card);
    // keep scrolling while the pointer is held near the top / bottom edge
    d.timer = setInterval(function () {
      var sc = d.scroller;
      var isPage = sc === document.scrollingElement || sc === document.documentElement;
      var top = isPage ? 0 : Math.max(0, sc.getBoundingClientRect().top);
      var bottom = isPage ? window.innerHeight : Math.min(window.innerHeight, sc.getBoundingClientRect().bottom);
      var step = d.y < top + 60 ? -14 : d.y > bottom - 60 ? 14 : 0;
      if (step) {
        sc.scrollTop += step;
        barDragUpdate();
      }
    }, 30);
    barDragUpdate();
  }

  function barDragUp() {
    barDragEnd(true);
  }

  function barDragCancel() {
    barDragEnd(false);
  }

  // anything in a bar card that does something on click: not a place to start a drag
  var BAR_DRAG_SKIP =
    'button, select, input, textarea, label, a, [onclick], .hi-hat, .snare, .kick, .tom, .sticking, ' +
    '.hh-label, .snare-label, .kick-label, .tom-label, .stickings-label, .ben-ride-label, .closeMeasureButton';

  document.addEventListener('pointerdown', function (e) {
    var t = e.target;
    if (!t || !t.closest || (e.button !== undefined && e.button !== 0) || class_number_of_measures < 2) return;
    var grip = t.closest('.ben-bar-grip');
    var from;
    if (grip) {
      from = parseInt(grip.getAttribute('data-bar'), 10);
    } else {
      // mouse / pen: grab the bar on any empty spot of its card (on touch that has to scroll the page)
      if (e.pointerType === 'touch') return;
      var card = t.closest('.staff-container');
      var num = card && card.id.match(/^staff-container(\d+)$/);
      if (!num || t.closest(BAR_DRAG_SKIP) || getComputedStyle(t).cursor === 'pointer') return;
      from = parseInt(num[1], 10) - 1;
    }
    if (class_bar_drag) barDragEnd(false);
    class_bar_drag = { from: from, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, active: false, slot: null, touch: e.pointerType === 'touch' };
    document.addEventListener('pointermove', barDragMove);
    document.addEventListener('pointerup', barDragUp);
    document.addEventListener('pointercancel', barDragCancel);
    if (grip) {
      e.preventDefault();
      barDragActivate(class_bar_drag); // the grip picks the bar up straight away
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && class_bar_drag) barDragEnd(false);
  });

  function restartPlaybackIfPlaying(forceStart) {
    var gu = root.myGrooveUtils;
    var wasPlaying = gu.isPlaying && gu.isPlaying();
    gu.midiNoteHasChanged();
    if (wasPlaying || forceStart) {
      gu.stopMIDI_playback();
      gu.startMIDI_playback();
    }
  }

  root.playFromBar = function (m) {
    if (class_play_from === m) {
      class_play_from = null; // click again to play from the start
      applyGridVisibility();
      restartPlaybackIfPlaying(false);
      return;
    }
    class_play_from = m;
    applyGridVisibility();
    restartPlaybackIfPlaying(true);
  };

  root.toggleLoopBar = function (m) {
    if (class_loop_bars[m]) delete class_loop_bars[m];
    else class_loop_bars[m] = true;
    applyGridVisibility();
    restartPlaybackIfPlaying(false);
  };

  // bars that the play button plays: looped bars, else from the chosen bar, else all
  function barsToPlay(useSelection) {
    if (root._benExportAll) useSelection = false; // audio export: always the whole groove
    var all = [];
    for (var m = 0; m < class_number_of_measures; m++) all.push(m);
    if (!useSelection) return all;
    var loops = all.filter((m) => class_loop_bars[m]);
    if (loops.length) return loops;
    if (class_play_from !== null && class_play_from < class_number_of_measures && !class_from_pass_done)
      return all.filter((m) => m >= class_play_from);
    return all;
  }

  // where in the grid / sheet the playback is, given the share of the MIDI that has played
  function timelinePosition(percent) {
    var total = 0;
    class_play_timeline.forEach((t) => (total += t.slots));
    if (!total) return null;
    var pos = percent * total;
    for (var i = 0; i < class_play_timeline.length; i++) {
      var t = class_play_timeline[i];
      if (pos < t.slots || i == class_play_timeline.length - 1) return { bar: t.bar, slot: Math.min(pos, t.slots - 1e-6), slots: t.slots };
      pos -= t.slots;
    }
    return null;
  }

  function fullSlotsPerMeasure() {
    var base = baseMeter();
    return root.myGrooveUtils.calc_notes_per_measure(fullSizeDivision(class_time_division), base[0], base[1]);
  }

  // ---------------------------------------------------------------------
  // Ben: play cursor + loop range directly on the sheet music.
  // Click a bar = play from there. Drag across bars = loop them.
  // Drag the loop's edge handles to change the range; x removes the loop.
  // ---------------------------------------------------------------------
  function loopRange() {
    var bars = Object.keys(class_loop_bars)
      .map(Number)
      .filter((m) => m < class_number_of_measures)
      .sort((a, b) => a - b);
    return bars.length ? [bars[0], bars[bars.length - 1]] : null;
  }

  function setLoopRange(a, b) {
    class_loop_bars = {};
    if (a !== null) for (var m = Math.min(a, b); m <= Math.max(a, b); m++) class_loop_bars[m] = true;
  }

  // per bar: {left, right, top, bottom} in px relative to #svgTarget
  function sheetBarRects(svgTarget) {
    var T = svgTarget.getBoundingClientRect();
    var marks = Array.prototype.slice.call(svgTarget.querySelectorAll('.benbar'));
    var n = class_number_of_measures;
    if (marks.length < n) return [];
    marks = marks.slice(marks.length - n); // skip legend bars, if shown
    var rects = [];
    var prevRow = null;
    var prevX = 0;
    marks.forEach(function (mk) {
      var svg = mk.ownerSVGElement;
      var S = svg.getBoundingClientRect();
      var r = mk.getBoundingClientRect();
      var x = r.left + r.width / 2 - T.left;
      var left = svg === prevRow ? prevX : S.left - T.left + 8;
      // a centred short sheet: its first bar starts where the music starts, not at the SVG's edge
      if (svg !== prevRow && svg._benContentX != null && svg.getScreenCTM && svg.getScreenCTM()) {
        var pt = svg.createSVGPoint();
        pt.x = svg._benContentX;
        pt.y = 0;
        left = pt.matrixTransform(svg.getScreenCTM()).x - T.left;
      }
      var st = svgTarget.scrollTop;
      rects.push({ left: left, right: x, top: S.top - T.top + st, bottom: S.bottom - T.top + st, svg: svg, first: svg !== prevRow });
      prevRow = svg;
      prevX = x;
    });
    return rects;
  }

  function barAtPoint(rects, x, y) {
    var best = -1;
    var bestDist = Infinity;
    rects.forEach(function (r, m) {
      var dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      var dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      var d = dy * 4 + dx;
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    });
    return best;
  }

  var class_sheet_drag = null;
  var SHEET_HOLD_MS = 300; // touch: how long to hold a bar on the sheet before it can be dragged
  var class_sheet_redraw_pending = false; // grid being rebuilt: the sheet + overlay are redrawn after

  function renderSheetOverlay() {
    var svgTarget = document.getElementById('svgTarget');
    if (!svgTarget || class_permutation_type != 'none') return;
    var layer = svgTarget.querySelector('.ben-sheet-layer');
    if (!layer) {
      layer = document.createElement('div');
      wireSheetLayer(layer);
      svgTarget.appendChild(layer);
    }
    var rects = sheetBarRects(svgTarget);
    layer._rects = rects;
    layer._anchors = {};
    layer.style.height = svgTarget.scrollHeight + 'px';
    updateSheetPin();
    fillSheetLayer(layer, rects);
    renderPopupOverlay();
  }

  // the see-through layer over the sheet that takes the clicks and drags (in the page, and over the copy of
  // the sheet in its own window: the same gestures work in both)
  function wireSheetLayer(layer) {
    {
      layer.className = 'ben-sheet-layer';
      layer.title = 'Click a bar to play from there. Shift+click to loop up to a bar. Drag a bar to move it. Right-click a bar to share just that bar.';
      // once a bar is being moved, a touch drag moves it instead of scrolling the page
      layer.addEventListener(
        'touchmove',
        function (e) {
          if (class_sheet_drag && class_sheet_drag.mode == 'move' && e.cancelable) e.preventDefault();
        },
        { passive: false }
      );
      layer.addEventListener('pointerdown', sheetPointerDown);
      // a long touch on the sheet opens no phone menu (it picks the bar up instead)
      layer.addEventListener('pointerdown', function (e) {
        layer._lastPointer = e.pointerType;
      }, true);
      layer.addEventListener('contextmenu', function (e) {
        if (layer._lastPointer === 'touch' || class_sheet_drag) {
          e.preventDefault();
          return;
        }
        // right-click on a bar: a menu to share that bar on its own
        var p = layerPoint(e);
        if (p.bar < 0) return;
        e.preventDefault();
        sheetBarMenu(e, p.bar, layer.ownerDocument);
      });
      layer.addEventListener('pointermove', sheetPointerMove);
      layer.addEventListener('pointerup', sheetPointerUp);
      layer.addEventListener('pointerleave', function () {
        var hv = layer.querySelector('.ben-sheet-hover');
        if (hv) hv.style.opacity = '0';
      });
      layer.addEventListener('pointercancel', function () {
        if (class_sheet_drag) clearTimeout(class_sheet_drag.holdTimer);
        if (class_sheet_drag && class_sheet_drag.ghost) class_sheet_drag.ghost.remove();
        class_sheet_drag = null;
        renderSheetOverlay();
      });
    }
  }

  // right-click menu on a bar of the sheet (also in the sheet's own window, which has none of
  // this page's stylesheets: the menu carries its own look there)
  function sheetBarMenu(event, m, doc) {
    doc = doc || document;
    var old = doc.getElementById('benSheetBarMenu');
    if (old) old.remove();
    var menu = doc.createElement('div');
    menu.id = 'benSheetBarMenu';
    menu.className = 'ben-add-bar-menu';
    var own = doc !== document;
    if (own)
      menu.style.cssText =
        'position:fixed;z-index:1000;display:flex;flex-direction:column;gap:4px;background:#fff;border:1px solid #cbd5e1;' +
        'border-radius:10px;padding:6px;box-shadow:0 10px 30px rgba(15,23,42,.18);font-family:inherit';
    var close = function () {
      menu.remove();
      doc.removeEventListener('pointerdown', outside, true);
      doc.removeEventListener('keydown', esc, true);
    };
    var outside = function (e) {
      if (!menu.contains(e.target)) close();
    };
    var esc = function (e) {
      if (e.key === 'Escape') close();
    };
    var b = doc.createElement('button');
    b.type = 'button';
    b.innerHTML = '<i class="fa fa-share-alt"></i> Share bar ' + (m + 1) + '\u2026';
    if (own) {
      b.textContent = 'Share bar ' + (m + 1) + '\u2026';
      b.style.cssText = 'font:inherit;font-size:14px;text-align:left;padding:6px 10px;border:none;background:transparent;border-radius:8px;cursor:pointer';
    }
    b.onclick = function () {
      close();
      // from the sheet's own window: the Share window opens in the page
      if (own) window.focus();
      root.show_FullURLPopup(m);
      window.benCount && window.benCount('share-bar');
    };
    menu.appendChild(b);
    doc.body.appendChild(menu);
    var vw = doc.defaultView.innerWidth;
    var vh = doc.defaultView.innerHeight;
    menu.style.left = Math.max(8, Math.min(vw - menu.offsetWidth - 8, event.clientX)) + 'px';
    menu.style.top = Math.max(8, Math.min(vh - menu.offsetHeight - 8, event.clientY)) + 'px';
    setTimeout(function () {
      doc.addEventListener('pointerdown', outside, true);
      doc.addEventListener('keydown', esc, true);
    }, 0);
  }
  root.sheetBarMenu = sheetBarMenu; // tests

  // loop, its edges, the play-from cursor and the marks of a bar being moved
  function fillSheetLayer(layer, rects) {
    var html = '';
    var range = class_sheet_drag && class_sheet_drag.range ? class_sheet_drag.range : loopRange();
    if (range) {
      for (var m = range[0]; m <= range[1]; m++) {
        var r = rects[m];
        if (!r) continue;
        html +=
          '<div class="ben-sheet-loop" style="left:' + r.left + 'px;top:' + r.top + 'px;width:' +
          (r.right - r.left) + 'px;height:' + (r.bottom - r.top) + 'px"></div>';
      }
      var a = rects[range[0]];
      var b = rects[range[1]];
      if (a && b) {
        html += '<div class="ben-sheet-handle" data-handle="start" title="Drag to change where the loop starts" style="left:' +
          (a.left - 10) + 'px;top:' + a.top + 'px;height:' + (a.bottom - a.top) + 'px"></div>';
        html += '<div class="ben-sheet-handle" data-handle="end" title="Drag to change where the loop ends" style="left:' +
          (b.right - 10) + 'px;top:' + b.top + 'px;height:' + (b.bottom - b.top) + 'px"></div>';
        if (!class_sheet_drag)
          html += '<button class="ben-sheet-loop-off" title="Stop looping" style="left:' + (b.right - 9) + 'px;top:' +
            (b.top - 9) + 'px">&times;</button>';
      }
    }
    var mv = class_sheet_drag && class_sheet_drag.mode == 'move' ? class_sheet_drag : null;
    // the marks of a bar being moved: only on the sheet it is being dragged on (page or window)
    if (mv && mv.layer && mv.layer !== layer) mv = null;
    if (mv) {
      var pr = rects[mv.from];
      if (pr)
        html += '<div class="ben-sheet-picked" style="left:' + pr.left + 'px;top:' + pr.top + 'px;width:' +
          (pr.right - pr.left) + 'px;height:' + (pr.bottom - pr.top) + 'px"></div>';
      if (mv.edge && mv.edge.h)
        html += '<div class="ben-sheet-drop ben-sheet-drop-h" style="left:' + mv.edge.left + 'px;top:' + (mv.edge.y - 2) +
          'px;width:' + (mv.edge.right - mv.edge.left) + 'px"></div>';
      else if (mv.edge)
        html += '<div class="ben-sheet-drop" style="left:' + (mv.edge.x - 2) + 'px;top:' + mv.edge.top + 'px;height:' +
          (mv.edge.bottom - mv.edge.top) + 'px"></div>';
    }
    var c = class_play_from !== null ? rects[class_play_from] : null;
    if (c)
      html += '<div class="ben-sheet-cursor" title="Playback starts here (click bar 1 to start from the beginning)" style="left:' +
        c.left + 'px;top:' + c.top + 'px;height:' + (c.bottom - c.top) + 'px"></div>';
    var hover = layer.querySelector('.ben-sheet-hover');
    layer.innerHTML = html;
    if (hover) layer.insertBefore(hover, layer.firstChild);
    var off = layer.querySelector('.ben-sheet-loop-off');
    if (off)
      off.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        e.preventDefault();
        setLoopRange(null);
        applyGridVisibility();
        restartPlaybackIfPlaying(false);
      });
  }

  function layerPoint(e) {
    var layer = e.currentTarget;
    var L = layer.getBoundingClientRect();
    var x = e.clientX - L.left;
    var y = e.clientY - L.top;
    return { layer: layer, x: x, y: y, bar: barAtPoint(layer._rects || [], x, y) };
  }

  // sheet: a see-through copy of one bar of the sheet music (a window onto a copy of its line)
  function makeSheetGhost(layer, m) {
    var r = layer._rects && layer._rects[m];
    if (!r || !r.svg) return null;
    var T = layer.parentNode.getBoundingClientRect();
    var S = r.svg.getBoundingClientRect();
    var st = layer.parentNode.scrollTop;
    // the layer may be in the sheet's own window: the copy goes in that window
    var doc = layer.ownerDocument;
    var getComputedStyle = doc.defaultView.getComputedStyle.bind(doc.defaultView);
    var ghost = doc.createElement('div');
    ghost.className = 'ben-drag-ghost ben-sheet-ghost';
    ghost.style.width = r.right - r.left + 'px';
    ghost.style.height = r.bottom - r.top + 'px';
    var copy = r.svg.cloneNode(true);
    Array.prototype.slice.call(copy.querySelectorAll('[id]')).forEach((el) => el.removeAttribute('id'));
    copy.removeAttribute('id');
    // the sheet's own look (e.g. the dark-mode invert) is set by rules that only match inside it
    var cs = getComputedStyle(r.svg);
    copy.style.filter = cs.filter;
    copy.style.color = cs.color;
    copy.style.fill = cs.fill;
    ghost.style.background = getComputedStyle(layer.parentNode).backgroundColor;
    copy.style.position = 'absolute';
    copy.style.width = S.width + 'px';
    copy.style.height = S.height + 'px';
    copy.style.left = -(r.left - (S.left - T.left)) + 'px';
    copy.style.top = -(r.top - (S.top - T.top + st)) + 'px';
    ghost.appendChild(copy);
    doc.body.appendChild(ghost);
    return ghost;
  }

  // sheet: while a bar is picked up, the gap it would land in (in front of / behind the bar under the pointer)
  function sheetMoveTarget(d, p) {
    var rects = p.layer._rects || [];
    var b = p.bar;
    var r = rects[b];
    if (!r) return;
    var n = rects.length;
    // a bar that has its line to itself: above / below it decides (the drop line runs between the lines)
    var alone = r.first && (!rects[b + 1] || rects[b + 1].first);
    var after;
    if (p.y < rects[0].top) {
      b = 0; // above the first line = in front of bar 1
      after = false;
    } else if (p.y > rects[n - 1].bottom) {
      b = n - 1; // below the last line = behind the last bar
      after = true;
    } else if (alone) after = p.y > (r.top + r.bottom) / 2;
    else after = p.x > (r.left + r.right) / 2;
    r = rects[b];
    alone = r.first && (!rects[b + 1] || rects[b + 1].first);
    var slot = b + (after ? 1 : 0);
    if (slot === d.from || slot === d.from + 1) {
      d.slot = null;
      d.edge = null;
      return;
    }
    d.slot = slot;
    if (alone) {
      var prev = rects[b - 1];
      var next = rects[b + 1];
      var y = after ? (next ? (r.bottom + next.top) / 2 : r.bottom - 3) : prev ? (prev.bottom + r.top) / 2 : r.top + 3;
      d.edge = { h: true, y: y, left: r.left - 8, right: r.right };
    } else {
      d.edge = { x: after ? r.right : r.left, top: r.top, bottom: r.bottom };
    }
  }

  // Sheet gestures: click a bar = play from there (or, while looping, stretch the loop to it);
  // drag a bar = move it in front of / behind another bar; drag a loop edge = change the loop.
  function sheetPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    var p = layerPoint(e);
    if (p.bar < 0) return;
    var handle = e.target && e.target.getAttribute && e.target.getAttribute('data-handle');
    var range = loopRange();
    if (handle && range) {
      class_sheet_drag = { mode: handle, anchor: handle == 'start' ? range[1] : range[0], range: range.slice(), moved: true };
    } else {
      var pd = (class_sheet_drag = {
        mode: 'press', start: p.bar, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false,
        touch: e.pointerType === 'touch', shift: e.shiftKey, layer: p.layer,
      });
      // touch: an up/down swipe must keep scrolling the page, so holding still a moment picks
      // the bar up (a clear sideways drag picks it up straight away)
      if (pd.touch && class_number_of_measures > 1)
        pd.holdTimer = setTimeout(function () {
          if (class_sheet_drag === pd && pd.mode == 'press') sheetMoveActivate(pd, p.layer);
        }, SHEET_HOLD_MS);
    }
    try {
      p.layer.setPointerCapture(e.pointerId);
    } catch (err) {
      /* ignore */
    }
    e.preventDefault();
  }

  function sheetPointerMove(e) {
    if (!class_sheet_drag) {
      var hp = layerPoint(e);
      var hr = hp.layer._rects && hp.layer._rects[hp.bar];
      var hv = hp.layer.querySelector('.ben-sheet-hover');
      if (!hv) {
        hv = document.createElement('div');
        hv.className = 'ben-sheet-hover';
        hp.layer.insertBefore(hv, hp.layer.firstChild);
      }
      if (hr) {
        hv.style.cssText = 'left:' + hr.left + 'px;top:' + hr.top + 'px;width:' + (hr.right - hr.left) + 'px;height:' + (hr.bottom - hr.top) + 'px;opacity:1';
      }
      return;
    }
    var p = layerPoint(e);
    if (p.bar < 0) return;
    var d = class_sheet_drag;
    d.x = e.clientX;
    d.y = e.clientY;
    var dist = Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy);
    if (d.mode == 'press') {
      if (class_number_of_measures < 2) return;
      if (d.touch) {
        var dx = Math.abs(e.clientX - d.sx);
        var dy = Math.abs(e.clientY - d.sy);
        if (dy > 8 && dy >= dx) {
          // that is a scroll, not a drag: let the page have it
          clearTimeout(d.holdTimer);
          d.mode = 'scroll';
          return;
        }
        if (dx < 12) return;
      } else if (dist < 3) return; // mouse: the slightest movement starts the move
      sheetMoveActivate(d, p.layer);
    }
    if (d.mode == 'scroll') return;
    if (d.mode == 'move') {
      if (dist >= 3) d.dragged = true;
      moveDragGhost(d.ghost, e.clientX - d.gx, e.clientY - d.gy);
      var oldSlot = d.slot;
      sheetMoveTarget(d, p);
      if (d.slot !== oldSlot || !d.shown) {
        d.shown = true;
        renderSheetOverlay();
      }
      return;
    }
    // dragging a loop edge
    var a = d.anchor;
    var nr = [Math.min(a, p.bar), Math.max(a, p.bar)];
    if (!d.range || nr[0] != d.range[0] || nr[1] != d.range[1]) {
      d.range = nr;
      renderSheetOverlay();
    }
  }

  // pick the pressed bar up: from now on the pointer moves it
  function sheetMoveActivate(d, layer) {
    clearTimeout(d.holdTimer);
    d.mode = 'move';
    d.moved = true;
    d.from = d.start;
    d.slot = null;
    d.edge = null;
    d.ghost = makeSheetGhost(layer, d.from);
    var gr = layer._rects[d.from];
    var GL = layer.getBoundingClientRect();
    // a long bar (one per line) is shrunk so the copy does not cover the whole sheet
    var gs = Math.min(1, 360 / Math.max(1, gr.right - gr.left));
    if (d.ghost) d.ghost._scale = gs;
    d.gx = (d.sx - GL.left - gr.left) * gs;
    d.gy = (d.sy - GL.top - gr.top) * gs;
    moveDragGhost(d.ghost, d.x - d.gx, d.y - d.gy);
    if (navigator.vibrate) navigator.vibrate(10);
    var hv = layer.querySelector('.ben-sheet-hover');
    if (hv) hv.style.opacity = '0';
    renderSheetOverlay();
  }

  function sheetPointerUp() {
    var d = class_sheet_drag;
    class_sheet_drag = null;
    if (!d) return;
    clearTimeout(d.holdTimer);
    if (d.ghost) d.ghost.remove();
    if (d.mode == 'scroll') return; // the finger scrolled the page: not a tap
    // picked up by the hold but never moved: that was just a tap
    if (d.mode == 'move' && !d.dragged) {
      d.mode = 'press';
      renderSheetOverlay();
    }
    if (d.mode == 'move') {
      renderSheetOverlay(); // drop the drag marks at once
      if (d.slot !== null) {
        previewBarOrder(d.from, d.slot);
        afterPaint(function () {
          root.moveBarTo(d.from, d.slot);
        });
      }
      return;
    }
    if (d.mode == 'start' || d.mode == 'end') {
      setLoopRange(d.range[0], d.range[1]);
      applyGridVisibility();
      restartPlaybackIfPlaying(false);
      return;
    }
    sheetBarTap(d.start, d.shift);
  }

  // a click on bar m of the sheet (here, or in the sheet's own window)
  function sheetBarTap(m, shift) {
    var range = loopRange();
    if (shift) {
      // Shift+click: loop from the cursor (or the loop's start) to this bar
      var from = range ? range[0] : class_play_from !== null ? class_play_from : m;
      if (range && m < range[0]) setLoopRange(m, range[1]);
      else setLoopRange(from, m);
      applyGridVisibility();
      restartPlaybackIfPlaying(false);
      return;
    }
    // click: move the play cursor to this bar (clicking it again plays from this bar again;
    // click bar 1 to go back to the start); a loop stops, so playback just runs on from here
    if (range) setLoopRange(null);
    class_play_from = m === 0 ? null : m;
    // you picked this bar to look at: the editor stops jumping along with playback (Follow turns it on again)
    if (class_follow_on) setFollow(false);
    phoneShowBar(m);
    var card = document.getElementById('staff-container' + (m + 1));
    if (card) {
      // you're reading the sheet: don't scroll it away to the editor
      if (!sheetReadableInPage()) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
      card.classList.remove('ben-flash');
      void card.offsetWidth; // restart the animation
      card.classList.add('ben-flash');
    }
    applyGridVisibility();
    restartPlaybackIfPlaying(false);
  }

  // the sheet's Loop button: start a loop on the play-from bar (or bar 1), or stop looping
  root.toggleSheetLoop = function () {
    if (loopRange()) {
      setLoopRange(null);
    } else {
      var m = class_play_from !== null && class_play_from < class_number_of_measures ? class_play_from : 0;
      setLoopRange(m, m);
    }
    applyGridVisibility();
    restartPlaybackIfPlaying(false);
  };

  var overlayResizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(overlayResizeTimer); // once, after resizing settles (not once per event)
    overlayResizeTimer = setTimeout(renderSheetOverlay, 300);
  });

  // ---------------------------------------------------------------------
  // Ben: optional "Ride" row. It is a view on the hi-hat lane: a slot is either
  // hi-hat-ish or ride/ride bell, stored as r/b in H= like normal Groove Scribe,
  // so links stay compatible with every Groove Scribe player.
  // ---------------------------------------------------------------------
  var RIDE_GREY = 'rgb(204, 204, 204)';

  // cymbal rows above the hi-hat: crash and ride. Each is a view on the hi-hat lane.
  var CYM_ROWS = [
    { key: 'crash', prefix: 'benC_', label: 'Crash', states: ['c'], on: 'crash', glyph: 'hh_crash',
      menu: [['crash', 'Crash'], ['crash2', 'Crash 2'], ['stacker', 'Stacker / china'], ['off', 'Off']], extra: { s: 'stacker', C: 'crashtwo' } },
      // (crash 2's element ids use 'crashtwo': 'hh_crash2' + 4 would clash with crash 1's 'hh_crash' + 24)
    { key: 'ride', prefix: 'benR_', label: 'Ride', states: ['r', 'b'], on: 'ride', glyph: 'hh_ride',
      menu: [['ride', 'Ride'], ['ride_bell', 'Ride bell'], ['off', 'Off']], extra: { b: 'ride_bell' } },
  ];
  // stacker (x) is shown in the crash row as well
  CYM_ROWS[0].states.push('s', 'C');
  function cymRowFor(st) {
    for (var i = 0; i < CYM_ROWS.length; i++) if (CYM_ROWS[i].states.indexOf(st) >= 0) return CYM_ROWS[i];
    return null;
  }

  // ---------------------------------------------------------------------
  // Ben: toms, cymbals, stickings, the left kick and the hi-hat foot per bar. A bar shows these
  // rows when you open them for that bar (its Instruments button; "Same rows in every bar" copies
  // them to every bar) and always when they hold notes, so a note is never hidden. Links carry these
  // notes whenever the groove has them: what is open only changes what the editor shows.
  // ---------------------------------------------------------------------
  // every row on its own (each tom, the crash and the ride too); 'toms' and 'cym' name their group
  var ROW_KINDS = ['t1', 't2', 't3', 't4', 'crash', 'ride', 'stick', 'kick2', 'foot'];
  var ROW_GROUPS = { toms: ['t1', 't2', 't3', 't4'], cym: ['crash', 'ride'] };
  function rowMembers(kind) {
    return ROW_GROUPS[kind] || [kind];
  }
  var ROW_INFO = {
    t1: { short: 'Tom 1' },
    t2: { short: 'Tom 2' },
    t3: { short: 'Tom 3' },
    t4: { short: 'Tom 4' },
    crash: { short: 'Crash' },
    ride: { short: 'Ride' },
    toms: { name: 'Toms', short: 'Toms', icon: 'fa-circle-o', hint: 'all four, or only the ones you use' },
    cym: { name: 'Cymbals (crash and ride)', short: 'Cymbals', icon: 'fa-dot-circle-o', hint: 'crash and ride, or one of them' },
    stick: { name: 'Stickings', short: 'Stickings', icon: 'fa-hand-paper-o', hint: 'R / L under the notes' },
    kick2: { name: 'Left kick (second bass drum, mi on the sheet)', short: 'Kick L', icon: 'fa-circle', hint: 'second bass drum, left foot' },
    foot: { name: 'Hi-hat foot', short: 'HH foot', icon: 'fa-times', hint: 'hi-hat played with the foot' },
  };
  var class_rows_open = {}; // bar index → { t1..t4, crash, ride, stick, kick2, foot } opened in that bar
  // "Same rows in every bar": while on, opening or closing a row does it in every bar (and new bars
  // get the same rows); turning it off gives every bar back the rows it had before
  var class_rows_same = null; // null, or { rows: {kind: open}, saved: copy of class_rows_open }

  function barHasRow(m, kind) {
    if (ROW_GROUPS[kind]) return ROW_GROUPS[kind].some((k) => barHasRow(m, k));
    var npm = class_notes_per_measure;
    var tom = /^t[1-4]$/.test(kind) ? +kind[1] : 0;
    for (var j = 0; j < npm; j++) {
      var id = m * npm + j;
      if (tom) {
        if (document.getElementById('tom_circle' + tom + '-' + id) && get_tom_state(id, tom, 'URL') !== '-') return true;
      } else if (kind === 'stick') {
        if (document.getElementById('sticking_right' + id) && get_sticking_state(id, 'URL') !== '-') return true;
      } else if (kind === 'kick2') {
        if (get_kick2_state(id, 'URL') !== '-') return true;
      } else if (kind === 'foot') {
        if (document.getElementById('kick_splash' + id) && kick_foot_parts(id).foot) return true;
      } else if (document.getElementById('hi-hat' + id)) {
        var cym = cymRowFor(get_hh_state(id, 'URL'));
        if (cym && cym.key === kind) return true;
      }
    }
    return false;
  }
  function anyBarHas(kind) {
    for (var m = 0; m < class_number_of_measures; m++) if (barHasRow(m, kind)) return true;
    return false;
  }
  // a row that holds notes stays open, also after its last note is taken away (until you close it)
  function rowShown(m, kind) {
    if (ROW_GROUPS[kind]) return ROW_GROUPS[kind].some((k) => rowShown(m, k));
    if (!class_rows_open[m] && class_rows_same) class_rows_open[m] = Object.assign({}, class_rows_same.rows);
    var o = (class_rows_open[m] = class_rows_open[m] || {});
    if (!o[kind] && barHasRow(m, kind)) o[kind] = true;
    return !!o[kind];
  }
  function applyBarRows() {
    for (var m = 0; m < class_number_of_measures; m++) {
      var c = document.getElementById('staff-container' + (m + 1));
      if (!c) continue;
      var stick = rowShown(m, 'stick');
      var kick2 = rowShown(m, 'kick2');
      var foot = rowShown(m, 'foot');
      for (var t = 1; t <= 4; t++) {
        var tomOn = rowShown(m, 't' + t);
        c.querySelectorAll('#tom' + t + '-container, #tom' + t + '-label').forEach(function (el) {
          el.style.visibility = tomOn ? 'visible' : 'hidden';
          el.style.display = tomOn ? 'block' : 'none';
        });
      }
      c.querySelectorAll('.stickings-container, .stickings-label').forEach((el) => (el.style.display = stick ? 'block' : 'none'));
      c.querySelectorAll('.ben-kick2-container, .ben-kick2-label').forEach((el) => (el.style.display = kick2 ? '' : 'none'));
      c.querySelectorAll('.ben-foot-container, .ben-foot-label').forEach((el) => (el.style.display = foot ? '' : 'none'));
      var btn = c.querySelector('.ben-inst-btn');
      var html = instButtonHTML(m);
      if (btn && btn.outerHTML !== html) btn.outerHTML = html;
    }
    var menu = document.getElementById('benRowsMenu');
    if (menu && menu.benRedraw) menu.benRedraw();
  }
  function setRows(bars, kind, open) {
    bars.forEach(function (m) {
      rowShown(m, 'stick'); // a new bar starts from "Same rows in every bar"
      class_rows_open[m] = class_rows_open[m] || {};
      rowMembers(kind).forEach((k) => (class_rows_open[m][k] = open));
    });
    renderRideRows();
    fitBarsToScreen();
  }
  function allBars() {
    var a = [];
    for (var m = 0; m < class_number_of_measures; m++) a.push(m);
    return a;
  }
  function allBarsShow(kind) {
    for (var m = 0; m < class_number_of_measures; m++) if (!rowShown(m, kind)) return false;
    return true;
  }
  // the old all-bars switches (Groove Scribe's API): force → show/hide, else swap
  function setRowsEverywhere(kind, force, showElseHide, dontRefreshScreen) {
    var show = force ? !!showElseHide : !allBarsShow(kind);
    setRows(allBars(), kind, show);
    if (!dontRefreshScreen) updateSheetMusic();
    return false;
  }
  root.toggleBarRows = function (m, kind) {
    return root.setBarRows(m, kind, !rowShown(m, kind));
  };
  // open or close a row (or a group: 'toms', 'cym') in bar m, or in every bar while "Same rows in every bar" is on.
  // false: nothing closed, because the rows hold notes (they stay open)
  root.setBarRows = function (m, kind, open) {
    if (!open && rowMembers(kind).every((k) => !rowShown(m, k) || barHasRow(m, k))) return false;
    if (class_rows_same) rowMembers(kind).forEach((k) => (class_rows_same.rows[k] = open));
    setRows(class_rows_same ? allBars() : [m], kind, open);
    // the sticking row reserves (or gives back) the room for its letters on the sheet now, not at the first R/L
    if (kind === 'stick') updateSheetMusic();
    if (window.benCount) window.benCount('bar-rows-' + kind);
    return true;
  };
  root.barRowShown = function (m, kind) {
    return rowShown(m, kind);
  };
  // on: every bar gets bar m's rows, and keeps them in step; off: every bar gets its own rows back
  root.sameRowsEveryBar = function (on, m) {
    if (on && !class_rows_same) {
      var rows = {};
      ROW_KINDS.forEach((k) => (rows[k] = rowShown(m || 0, k)));
      class_rows_same = { rows: rows, saved: JSON.parse(JSON.stringify(class_rows_open)) };
      ROW_KINDS.forEach((k) => setRows(allBars(), k, rows[k]));
    } else if (!on && class_rows_same) {
      class_rows_open = class_rows_same.saved;
      class_rows_same = null;
      renderRideRows();
      fitBarsToScreen();
    } else return;
    updateSheetMusic();
    if (window.benCount) window.benCount('bar-rows-same-' + (on ? 'on' : 'off'));
  };
  root.sameRowsEveryBarOn = function () {
    return !!class_rows_same;
  };
  // one "Instruments" button per bar: a checklist of the rows for that bar
  function instButtonHTML(m) {
    var n = ROW_KINDS.filter((k) => rowShown(m, k)).length;
    return (
      '<button type="button" class="ben-inst-btn' + (n ? ' on' : '') + '" data-bar="' + m + '" aria-haspopup="true" title="Toms, cymbals, stickings, left kick and hi-hat foot in this bar" ' +
      'onclick="return myGrooveWriter.instrumentsMenu(event,' + m + ')" oncontextmenu="return myGrooveWriter.instrumentsMenu(event,' + m + ')">' +
      '<i class="fa fa-plus"></i><span class="ben-inst-lbl">Instruments</span>' + (n ? '<span class="ben-inst-cnt">' + n + '</span>' : '') + '<i class="fa fa-caret-down"></i></button>'
    );
  }
  function barRowButtonsHTML(m) {
    return instButtonHTML(m);
  }
  root.instrumentsMenu = function (event, m) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    var old = document.getElementById('benRowsMenu');
    if (old) {
      var same = old.benBar === m;
      old.remove();
      if (same) return false;
    }
    var menu = document.createElement('div');
    menu.id = 'benRowsMenu';
    menu.className = 'ben-add-bar-menu ben-rows-menu';
    menu.setAttribute('role', 'menu');
    menu.benBar = m;
    var head = document.createElement('div');
    head.className = 'ben-rows-head';
    head.textContent = 'Rows in bar ' + (m + 1);
    menu.appendChild(head);
    var list = document.createElement('div');
    menu.appendChild(list);
    var note = document.createElement('div');
    note.className = 'ben-rows-note';
    menu.appendChild(note);
    var every = document.createElement('label');
    every.className = 'ben-rows-item ben-rows-every';
    every.title = 'On: every bar shows the rows of this bar, and opening or closing a row does it in every bar. Off: every bar gets its own rows back.';
    var everyBox = document.createElement('input');
    everyBox.type = 'checkbox';
    everyBox.onchange = function () {
      root.sameRowsEveryBar(everyBox.checked, m);
      menu.benRedraw();
    };
    every.appendChild(everyBox);
    var everyTxt = document.createElement('span');
    everyTxt.innerHTML = '<b>Same rows in every bar</b><small>untick to give each bar its own rows back</small>';
    every.appendChild(everyTxt);
    var rev = document.createElement('button');
    rev.type = 'button';
    rev.className = 'ben-rows-reverse';
    rev.innerHTML = '<i class="fa fa-exchange"></i> Reverse stickings R/L in this bar';
    rev.onclick = function () {
      root.stickingsReverseRL(m);
    };
    menu.appendChild(every);
    menu.appendChild(rev);
    menu.benRedraw = function () {
      rev.style.display = barHasRow(m, 'stick') ? '' : 'none';
      everyBox.checked = !!class_rows_same;
      head.textContent = class_rows_same ? 'Rows in every bar' : 'Rows in bar ' + (m + 1);
      list.textContent = '';
      var stays = function (k) {
        note.textContent = ROW_INFO[k].short + ' has notes in this bar, so the row stays open. Clear them to close it.';
      };
      ['toms', 'cym', 'stick', 'kick2', 'foot'].forEach(function (k) {
        var members = rowMembers(k);
        var shown = members.filter((x) => rowShown(m, x)).length;
        var l = document.createElement('label');
        l.className = 'ben-rows-item' + (barHasRow(m, k) ? ' has' : '');
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = shown === members.length;
        cb.indeterminate = shown > 0 && shown < members.length;
        cb.setAttribute('data-kind', k);
        // a group: ticked opens all its rows, unticked closes them (rows with notes stay)
        cb.onchange = function () {
          note.textContent = '';
          var open = shown < members.length;
          if (!root.setBarRows(m, k, open) && !open) stays(k);
          menu.benRedraw();
        };
        l.appendChild(cb);
        var t = document.createElement('span');
        t.innerHTML = '<b></b><small></small>';
        t.querySelector('b').textContent = ROW_INFO[k].short;
        t.querySelector('small').textContent = ROW_INFO[k].hint;
        l.appendChild(t);
        list.appendChild(l);
        if (members.length < 2) return;
        // each tom, the crash and the ride on their own
        var chips = document.createElement('div');
        chips.className = 'ben-rows-chips';
        members.forEach(function (x) {
          var on = rowShown(m, x);
          var c = document.createElement('button');
          c.type = 'button';
          c.className = 'ben-rows-chip' + (on ? ' on' : '') + (barHasRow(m, x) ? ' has' : '');
          c.setAttribute('data-kind', x);
          c.setAttribute('aria-pressed', String(on));
          c.textContent = ROW_INFO[x].short;
          c.onclick = function () {
            note.textContent = '';
            if (root.toggleBarRows(m, x) === false) stays(x);
            menu.benRedraw();
          };
          chips.appendChild(c);
        });
        list.appendChild(chips);
      });
    };
    menu.benRedraw();
    document.body.appendChild(menu);
    var anchor = event && event.currentTarget && event.currentTarget.getBoundingClientRect ? event.currentTarget : document.querySelector('#staff-container' + (m + 1) + ' .ben-inst-btn');
    var r = anchor ? anchor.getBoundingClientRect() : { left: 40, bottom: 120 };
    // below the button, or above it when there is no room below
    var h = menu.offsetHeight;
    var top = r.bottom + 6;
    if (top + h > window.innerHeight - 8 && r.top - 6 - h >= 8) top = r.top - 6 - h;
    menu.style.top = Math.max(8, top) + 'px';
    menu.style.left = Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, r.left)) + 'px';
    setTimeout(function () {
      document.addEventListener(
        'pointerdown',
        function close(e) {
          if (menu.contains(e.target) || (e.target.closest && e.target.closest('.ben-inst-btn'))) return;
          menu.remove();
          document.removeEventListener('pointerdown', close, true);
        },
        true
      );
    }, 0);
    return false;
  };

  function setRideSlot(id, mode) {
    set_hh_state(id, mode, mode != 'off');
    updateSheetMusic();
  }

  root.moveBarMenu = function (event, m) {
    var old = document.getElementById('benMoveMenu');
    if (old) old.remove();
    var menu = document.createElement('div');
    menu.id = 'benMoveMenu';
    menu.className = 'ben-add-bar-menu';
    var R = event.currentTarget ? event.currentTarget.getBoundingClientRect() : { left: event.clientX, bottom: event.clientY };
    [
      [-1, '\u2190 Move to bar ' + m, m > 0],
      [1, 'Move to bar ' + (m + 2) + ' \u2192', m < class_number_of_measures - 1],
    ].forEach(function (o) {
      if (!o[2]) return;
      var b = document.createElement('button');
      b.textContent = o[1];
      b.onclick = function () {
        menu.remove();
        root.moveBar(m, o[0]);
        if (oneBarMode()) root.phoneGoToBar(m + o[0], 0);
      };
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    menu.style.left = Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, R.left)) + 'px';
    menu.style.top = R.bottom + 6 + 'px';
    setTimeout(function () {
      document.addEventListener('pointerdown', function close(e) {
        if (!menu.contains(e.target)) {
          menu.remove();
          document.removeEventListener('pointerdown', close, true);
        }
      }, true);
    }, 0);
  };

  function rideMenu(event, id, cym) {
    var old = document.getElementById('benRideMenu');
    if (old) old.remove();
    var menu = document.createElement('div');
    menu.id = 'benRideMenu';
    menu.className = 'ben-add-bar-menu';
    menu.style.left = event.clientX + 'px';
    menu.style.top = event.clientY + 'px';
    cym.menu.forEach(function (o) {
      var b = document.createElement('button');
      b.textContent = o[1];
      b.onclick = function () {
        menu.remove();
        setRideSlot(id, o[0]);
      };
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
    setTimeout(function () {
      document.addEventListener('pointerdown', function close(e) {
        if (!menu.contains(e.target)) {
          menu.remove();
          document.removeEventListener('pointerdown', close, true);
        }
      }, true);
    }, 0);
  }

  function buildCymRow(container, hhRow, cym) {
    var row = hhRow.cloneNode(true);
    row.className = 'hi-hat-container ben-ride-container ben-cym-' + cym.key;
    row.querySelectorAll('[id]').forEach(function (el) {
      el.id = cym.prefix + el.id;
      el.removeAttribute('onclick');
      el.removeAttribute('oncontextmenu');
      el.removeAttribute('onmouseenter');
    });
    row.addEventListener('click', function (e) {
      var cell = e.target.closest('.hi-hat');
      if (!cell) return;
      var id = parseInt(cell.id.replace(cym.prefix + 'hi-hat', ''), 10);
      setRideSlot(id, cymRowFor(get_hh_state(id, 'URL')) === cym ? 'off' : cym.on);
    });
    row.addEventListener('contextmenu', function (e) {
      var cell = e.target.closest('.hi-hat');
      if (!cell) return;
      e.preventDefault();
      rideMenu(e, parseInt(cell.id.replace(cym.prefix + 'hi-hat', ''), 10), cym);
    });
    return row;
  }

  function renderRideRows() {
    applyBarRows();
    var npm = class_notes_per_measure;
    for (var m = 0; m < class_number_of_measures; m++) {
      var container = document.getElementById('staff-container' + (m + 1));
      if (!container) continue;
      var show = rowShown(m, 'cym');
      var hhRow = container.querySelector('.hi-hat-container:not(.ben-ride-container)');
      container.classList.toggle('ben-ride-on', show);
      if (!show) {
        container.querySelectorAll('.ben-ride-container, .ben-ride-label').forEach((el) => el.remove());
        container.querySelectorAll('.hi-hat.ben-on-ride').forEach((c) => c.classList.remove('ben-on-ride'));
        continue;
      }
      if (!hhRow) continue;
      var hhLabel = container.querySelector('.hh-label:not(.ben-ride-label)');
      // the crash and the ride each have a row of their own (crash on top), each opened on its own
      CYM_ROWS.slice()
        .reverse()
        .forEach(function (cym) {
          var row = container.querySelector('.ben-cym-' + cym.key);
          var label = container.querySelector('.ben-label-' + cym.key);
          if (!rowShown(m, cym.key)) {
            if (row) row.remove();
            if (label) label.remove();
            return;
          }
          // above the hi-hat row, and above the rows of the cymbals below it in CYM_ROWS
          var nextRow = hhRow;
          var nextLabel = hhLabel;
          CYM_ROWS.slice(CYM_ROWS.indexOf(cym) + 1).forEach(function (later) {
            var r = container.querySelector('.ben-cym-' + later.key);
            var l = container.querySelector('.ben-label-' + later.key);
            if (r && nextRow === hhRow) nextRow = r;
            if (l && nextLabel === hhLabel) nextLabel = l;
          });
          if (!row) hhRow.parentNode.insertBefore(buildCymRow(container, hhRow, cym), nextRow);
          if (!label && hhLabel) {
            label = document.createElement('div');
            label.className = 'hh-label ben-ride-label ben-label-' + cym.key;
            label.textContent = cym.label;
            label.title = 'Click a cell: ' + cym.label.toLowerCase() + ' on/off. Right-click a cell: more options';
            hhLabel.parentNode.insertBefore(label, nextLabel);
          }
        });
      // sync cells, visibility and spacers with the hi-hat row
      for (var j = 0; j < npm; j++) {
        var id = m * npm + j;
        var hhCell = document.getElementById('hi-hat' + id);
        if (!hhCell) continue;
        var st = get_hh_state(id, 'URL');
        var owner = cymRowFor(st);
        hhCell.classList.toggle('ben-on-ride', !!owner);
        CYM_ROWS.forEach(function (cym) {
          var cell = document.getElementById(cym.prefix + 'hi-hat' + id);
          if (!cell) return;
          cell.style.display = hhCell.style.display;
          cell.querySelectorAll('.note_part').forEach((p) => (p.style.color = 'transparent'));
          var glyph = cym.glyph;
          if (owner === cym && cym.extra[st]) glyph = 'hh_' + cym.extra[st];
          var g = document.getElementById(cym.prefix + glyph + id);
          if (g) g.style.color = owner === cym ? constant_note_on_color_hex : RIDE_GREY;
        });
      }
      var hs = hhRow.children;
      container.querySelectorAll('.ben-ride-container').forEach(function (row) {
        var rs = row.children;
        for (var k = 0; k < hs.length && k < rs.length; k++)
          if (hs[k].classList.contains('space_between_note_groups')) rs[k].style.display = hs[k].style.display;
      });
    }
  }

  root.showHideRide = function (force, showElseHide) {
    return setRowsEverywhere('cym', force, showElseHide, true);
  };

  // clicking a hi-hat cell that holds a ride note puts a hi-hat there (the ride lives in its own row)
  document.addEventListener(
    'click',
    function (e) {
      var cell = e.target.closest && e.target.closest('.hi-hat.ben-on-ride');
      if (!cell || !cell.id || /^ben[RC]_/.test(cell.id)) return;
      e.stopPropagation();
      e.preventDefault();
      setRideSlot(parseInt(cell.id.replace('hi-hat', ''), 10), 'normal');
    },
    true
  );

  // ---------------------------------------------------------------------
  // Ben: pinned sheet (stays visible while you scroll the grid) and
  // playback that follows the playing bar in the grid and in the sheet.
  // ---------------------------------------------------------------------
  var class_sheet_pinned = true;
  try {
    var savedPin = localStorage.getItem('benSheetPinned');
    // default: pinned on computers, not on phones (screen space)
    class_sheet_pinned = savedPin === null ? !window.matchMedia('(max-width: 720px), (max-height: 520px)').matches : savedPin !== '0';
  } catch (e) {
    /* storage may be unavailable */
  }

  // ---- sheet layout: on top (default), side by side (sheet left or right), or in its own window.
  // The choice is remembered in this browser (Look menu, or the menu on the sheet), except the own
  // window: a browser only opens a window on a click, so the app always opens with the sheet in the
  // page, and the own window lasts until it is closed.
  var SHEET_LAYOUTS = ['top', 'split', 'split-right', 'window'];
  var class_sheet_layout = 'top';
  try {
    class_sheet_layout = localStorage.getItem('benLayout') || 'top';
    if (SHEET_LAYOUTS.indexOf(class_sheet_layout) < 0) class_sheet_layout = 'top';
    // saved by an older version: open with the sheet in the page it was in before
    if (class_sheet_layout == 'window') {
      class_sheet_layout = lastPageLayout();
      localStorage.setItem('benLayout', class_sheet_layout);
    }
    var savedH = localStorage.getItem('benSheetMaxH');
    if (savedH) document.documentElement.style.setProperty('--ben-sheet-maxh', savedH);
  } catch (e) {
    /* ignore */
  }
  function applySheetLayoutClasses() {
    var de = document.documentElement;
    de.classList.toggle('ben-split', class_sheet_layout == 'split' || class_sheet_layout == 'split-right');
    de.classList.toggle('ben-split-right', class_sheet_layout == 'split-right');
    de.classList.toggle('ben-popped', class_sheet_layout == 'window');
    var lay = document.getElementById('benSheetLayout');
    if (lay) lay.value = class_sheet_layout;
    renderPopNote();
  }
  var benPop = null;
  function benPopupOpen() {
    return benPop && !benPop.closed;
  }
  function openSheetWindow() {
    // reuses the window if it is still open (e.g. after a reload of this page)
    var w = window.open('', 'drumsheet_sheet', 'width=1100,height=760');
    if (!w) {
      alert('Your browser blocked the extra window. Allow pop-ups for this site and try again.');
      return false;
    }
    benPop = w;
    var d = w.document;
    d.open();
    d.write(
      '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Drumsheet: sheet music</title><style>' +
        'body{margin:0;background:#fff;color:#0f172a;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}' +
        '#bar{position:sticky;top:0;z-index:20;display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 16px;background:#0f172a;color:#e2e8f0}' +
        '#bar b{font-size:14px;margin-right:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%}' +
        '#bar button,#bar select{font:inherit;font-size:13px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;border-radius:8px;padding:6px 12px;cursor:pointer}' +
        '#bar select{padding:6px 8px}' +
        '#bar button:hover,#bar select:hover{border-color:#64748b}#bar button.on{background:#7c3aed;border-color:#7c3aed;color:#fff}' +
        '#play{min-width:84px}#hint{font-size:12px;color:#94a3b8;white-space:nowrap}' +
        '#zoom{display:flex}#zoom button{border-radius:0;margin-left:-1px}#zoom button:first-child{border-radius:8px 0 0 8px;margin:0}' +
        '#zoom button:last-child{border-radius:0 8px 8px 0}#zoomval{min-width:58px}' +
        '#s{position:relative;padding:16px 20px}' +
        '#m{position:relative;margin:0 auto}' +
        '#mc svg{display:block;width:100%;height:auto;margin:0 0 6px}' +
        '.abcr{fill:transparent}.abcr.highlighted{fill:rgba(124,58,237,.25)}' +
        '#o{position:absolute;inset:0;pointer-events:none;z-index:10}' +
        '#o div{position:absolute}' +
        '#o .ph{left:0;top:0;width:2px;border-radius:1px;background:rgba(50,126,173,.85);box-shadow:0 0 0 2px rgba(50,126,173,.18);will-change:transform}' +
        '@media (max-width:1300px){#hint{display:none}}' +
        '</style><style id="layercss"></style></head><body>' +
        '<div id="bar"><b id="t">Drumsheet</b><span id="hint">Click a bar to play from there · Shift+click = loop · Drag a bar to move it · Right-click = share the bar · Space = play/stop</span>' +
        '<select id="bpl" title="Bars per line" aria-label="Bars per line"></select>' +
        '<span id="zoom" role="group" aria-label="Zoom"><button id="zoomout" type="button" title="Smaller (Ctrl + scroll, or Ctrl and -)" aria-label="Zoom out">−</button>' +
        '<button id="zoomval" type="button" title="Back to 100%"></button>' +
        '<button id="zoomin" type="button" title="Bigger (Ctrl + scroll, or Ctrl and +)" aria-label="Zoom in">+</button></span>' +
        '<button id="follow" type="button"></button>' +
        '<button id="loop" type="button">Loop</button><button id="play" type="button">▶ Play</button>' +
        '<button id="back" type="button" title="Put the sheet back in the editor page and close this window">Back in the page</button></div>' +
        '<div id="s"><div id="m"><div id="mc"></div></div><div id="o"></div></div></body></html>'
    );
    d.close();
    // playing from this window while it covers the page: the page counts as in use (see groove_utils.js)
    GrooveUtils.addPlaybackWindow(w);
    d.getElementById('play').onclick = function () {
      root.myGrooveUtils.startOrStopMIDI_playback();
      updatePopupBar();
    };
    d.getElementById('loop').onclick = function () {
      root.toggleSheetLoop();
    };
    d.getElementById('follow').onclick = function () {
      setFollow(!class_follow_on);
    };
    d.getElementById('back').onclick = function () {
      setSheetLayout(lastPageLayout());
    };
    var bpl = d.getElementById('bpl');
    bpl.innerHTML = BARS_PER_LINE_OPTIONS;
    bpl.value = String(getBarsPerLineSetting());
    bpl.onchange = function () {
      setBarsPerLine(bpl.value);
    };
    d.getElementById('zoomout').onclick = function () {
      stepSheetZoom(-1);
    };
    d.getElementById('zoomin').onclick = function () {
      stepSheetZoom(1);
    };
    d.getElementById('zoomval').onclick = function () {
      setSheetZoom(1);
    };
    // the browser's own zoom can't make the sheet smaller (it always fills the window): its gestures zoom the sheet
    d.addEventListener(
      'wheel',
      function (e) {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        setSheetZoom(class_sheet_zoom * Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) / 1000));
      },
      { passive: false }
    );
    d.addEventListener('keydown', function (e) {
      if ((!e.ctrlKey && !e.metaKey) || e.altKey) return;
      if (e.key === '0') setSheetZoom(1); // and the browser resets its own zoom too
      else if (e.key === '+' || e.key === '=' || e.key === '-') {
        e.preventDefault();
        stepSheetZoom(e.key === '-' ? -1 : 1);
      }
    });
    // the same gestures as on the sheet in the page: click, shift+click, drag a bar, drag the loop's edges
    var layer = d.createElement('div');
    wireSheetLayer(layer);
    d.getElementById('m').appendChild(layer);
    d.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.code === 'Space') && !/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) {
        e.preventDefault();
        root.myGrooveUtils.startOrStopMIDI_playback();
        updatePopupBar();
      }
    });
    w.addEventListener('resize', function () {
      if (benPopupOpen()) sizePopupSheet(); // right away; the bars per line follow when the resizing stops
      clearTimeout(w._t);
      w._t = setTimeout(root.refresh_ABC, 200);
    });
    w.addEventListener('beforeunload', function () {
      GrooveUtils.removePlaybackWindow(w);
      // closed by the user: the sheet comes back in the page
      setTimeout(sheetBackIfWindowGone, 300);
    });
    startPopupTick();
    w.focus();
    return true;
  }
  // the layout the sheet had in the page before it went to its own window
  function lastPageLayout() {
    var l = 'top';
    try {
      l = localStorage.getItem('benLayoutBeforeWindow') || 'top';
    } catch (e) {
      /* ignore */
    }
    return SHEET_LAYOUTS.indexOf(l) >= 0 && l != 'window' ? l : 'top';
  }
  // the sheet window is gone (closed, also without telling this page): the sheet comes back in the page
  function sheetBackIfWindowGone() {
    if (class_sheet_layout == 'window' && !benPopupOpen()) setSheetLayout(lastPageLayout());
  }
  // e.g. back in this page after closing the sheet window
  window.addEventListener('focus', sheetBackIfWindowGone);
  // this page closes or reloads: the sheet window would stay behind as a copy that no longer works
  window.addEventListener('pagehide', function () {
    if (benPopupOpen()) benPop.close();
  });
  // forNow: change the layout without saving it as the choice for next time
  // ('window' is never saved: see SHEET_LAYOUTS)
  function setSheetLayout(mode, forNow) {
    if (SHEET_LAYOUTS.indexOf(mode) < 0) mode = 'top';
    if (mode == 'window' && class_sheet_layout != 'window')
      try {
        localStorage.setItem('benLayoutBeforeWindow', class_sheet_layout);
      } catch (e) {
        /* ignore */
      }
    if (mode == 'window') {
      // blocked: the sheet stays where it was
      if (!benPopupOpen() && !openSheetWindow()) mode = lastPageLayout();
    } else if (benPopupOpen()) {
      var w = benPop;
      benPop = null;
      GrooveUtils.removePlaybackWindow(w);
      w.close();
    }
    class_sheet_layout = mode;
    applySheetLayoutClasses();
    try {
      if (!forNow && mode != 'window') localStorage.setItem('benLayout', mode);
    } catch (e) {
      /* ignore */
    }
    root.refresh_ABC();
    setTimeout(applyGridVisibility, 50);
  }
  root.setSheetLayout = setSheetLayout;
  applySheetLayoutClasses();
  root.getSheetLayout = function () {
    return class_sheet_layout;
  };
  // in the page, while the sheet lives in its own window: a note with buttons
  function renderPopNote() {
    var div = document.getElementById('sheetMusicDiv');
    var note = document.getElementById('benPopNote');
    if (class_sheet_layout != 'window') {
      if (note) note.remove();
      return;
    }
    if (!div) return;
    if (!note) {
      note = document.createElement('div');
      note.id = 'benPopNote';
      div.insertBefore(note, div.firstChild);
      note.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('button[data-act]');
        if (!b) return;
        if (b.getAttribute('data-act') == 'here') setSheetLayout(lastPageLayout());
        else if (benPopupOpen()) benPop.focus();
        else if (openSheetWindow()) {
          root.refresh_ABC();
          renderPopNote();
        }
      });
    }
    var open = benPopupOpen();
    note.innerHTML =
      '<span>' + (open ? 'The sheet music is open in its own window.' : 'The sheet music goes in its own window.') + '</span>' +
      '<button type="button" data-act="open">' + (open ? 'Show the window' : '<i class="fa fa-external-link"></i> Open the sheet window') + '</button>' +
      '<button type="button" data-act="here">Show it here</button>';
  }
  // ---- size of the sheet in its own window: auto fits the whole groove, zoom makes that smaller or bigger
  var POP_LINE_GAP = 6; // px under every line (#mc svg)
  var class_sheet_zoom = 1;
  try {
    class_sheet_zoom = clampSheetZoom(parseFloat(localStorage.getItem('benSheetZoom')));
  } catch (e) {
    /* ignore */
  }
  // the room for the music in the window, without the bar on top and the padding (#s)
  function popupRoom() {
    var bar = benPop.document.getElementById('bar');
    return { w: benPop.innerWidth - 40, h: benPop.innerHeight - (bar ? bar.offsetHeight : 56) - 34 };
  }
  function sizePopupSheet() {
    var d = benPop.document;
    var m = d.getElementById('m');
    if (!m) return;
    var fit = 0;
    var room = popupRoom();
    if (!getBarsPerLineSetting() && class_permutation_type == 'none') {
      var lines = Array.prototype.map.call(d.querySelectorAll('#mc svg'), function (svg) {
        var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        return [vb[2] || 0, vb[3] || 0];
      });
      fit = fitSheetWidth(room.w, room.h, lines, POP_LINE_GAP);
    }
    m.style.width = fit ? Math.round(fit * class_sheet_zoom) + 'px' : class_sheet_zoom * 100 + '%';
    // sideways scrolling only when zoomed in past the window (the loop's edges stick out a little)
    d.getElementById('s').style.overflowX = (fit || room.w) * class_sheet_zoom > room.w + 1 ? 'auto' : '';
  }
  function setSheetZoom(z) {
    z = clampSheetZoom(z);
    if (Math.abs(z - 1) < 0.02) z = 1;
    var ratio = z / class_sheet_zoom;
    class_sheet_zoom = z;
    try {
      localStorage.setItem('benSheetZoom', String(z));
    } catch (e) {
      /* ignore */
    }
    if (!benPopupOpen()) return;
    var top = benPop.scrollY;
    sizePopupSheet();
    benPop.scrollTo(0, top * ratio); // the same bars stay in view
    renderPopupOverlay();
  }
  function stepSheetZoom(dir) {
    var tenths = class_sheet_zoom * 10;
    setSheetZoom((dir > 0 ? Math.floor(tenths + 0.01) + 1 : Math.ceil(tenths - 0.01) - 1) / 10);
  }
  // copy the sheet into the pop-out window after every redraw (and the playback highlight)
  function mirrorSheetToPopup() {
    if (!benPopupOpen()) return;
    var box = benPop.document.getElementById('mc');
    if (!box) return;
    box.innerHTML = Array.prototype.map
      .call(document.querySelectorAll('#svgTarget svg'), function (el) {
        return el.outerHTML;
      })
      .join('');
    sizePopupSheet();
    var t = benPop.document.getElementById('t');
    var title = document.getElementById('tuneTitle');
    if (t) t.textContent = (title && title.value) || 'Drumsheet';
    renderPopupOverlay();
  }
  // the CSS of the sheet's layer (loop, edges, cursor, hover, a bar being moved) for the window: the rules
  // from this page's style sheets, with the colours they use
  var class_layer_css = null;
  function sheetLayerCSS() {
    if (class_layer_css !== null) return class_layer_css;
    var out = [];
    var keep = /ben-sheet|ben-drag-ghost/;
    var walk = function (rules) {
      Array.prototype.forEach.call(rules || [], function (r) {
        if (r.cssRules && r.media) {
          var inner = [];
          Array.prototype.forEach.call(r.cssRules, function (x) {
            if (keep.test(x.selectorText || '')) inner.push(x.cssText);
          });
          if (inner.length) out.push('@media ' + r.media.mediaText + '{' + inner.join('') + '}');
        } else if (keep.test(r.selectorText || '')) {
          // rules aimed at the page's sheet (#svgTarget …) go for the window's sheet too
          out.push(r.cssText.replace(/#svgTarget/g, '#m'));
        }
      });
    };
    Array.prototype.forEach.call(document.styleSheets, function (sh) {
      try {
        walk(sh.cssRules);
      } catch (e) {
        /* a sheet from another site: not ours */
      }
    });
    class_layer_css = out.join('\n');
    return class_layer_css;
  }
  // the play-from cursor and the looped bars, drawn on the window's copy of the sheet
  // the window takes the look of the sheet in the page (light / dark theme, colours, highlight)
  function popupTheme(d) {
    var target = document.getElementById('svgTarget');
    var svg = target && target.querySelector('svg');
    var bg = '#fff';
    for (var el = target; el; el = el.parentElement) {
      var b = getComputedStyle(el).backgroundColor;
      if (b && b != 'transparent' && b != 'rgba(0, 0, 0, 0)') {
        bg = b;
        break;
      }
    }
    var html = document.documentElement;
    var dark = html.classList.contains('ben-dark');
    var rootCs = getComputedStyle(html);
    var brand = rootCs.getPropertyValue('--ben-brand').trim() || '#7c3aed';
    var vars = ['--ben-brand', '--ben-brand-ink', '--ben-accent', '--ben-green', '--ben-surface', '--ben-ink', '--ben-muted', '--ben-line', '--ben-radius', '--ben-ease']
      .map(function (v) {
        var val = rootCs.getPropertyValue(v).trim();
        return val ? v + ':' + val : '';
      })
      .filter(Boolean)
      .join(';');
    var nav = document.getElementById('TopNav');
    var navCs = nav ? getComputedStyle(nav) : null;
    var css =
      ':root{' + vars + '}' +
      'body{background:' + bg + ';color:' + (dark ? '#e2e8f0' : '#0f172a') + ';font-family:' + getComputedStyle(document.body).fontFamily + '}' +
      '#mc svg{filter:' + (svg ? getComputedStyle(svg).filter : 'none') + '}' +
      '.abcr.highlighted{fill:' + (dark ? 'rgb(222,104,7)' : rootCs.getPropertyValue('--highlight-color').trim() || brand) +
      ';fill-opacity:' + (dark ? 0.35 : 0.2) + '}' +
      '#bar button.on{background:' + brand + ';border-color:' + brand + '}' +
      (navCs ? '#bar{background:' + navCs.backgroundColor + ';color:' + navCs.color + ';border-bottom:1px solid ' + (dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.08)') + '}' : '') +
      (dark ? '.ben-sheet-hover{background:rgba(255,255,255,.06)}' : '#bar button,#bar select{background:#fff;color:#0f172a;border-color:#cbd5e1}#bar button.on{color:#fff}#hint{color:#64748b}');
    var st = d.getElementById('theme');
    if (!st) {
      st = d.createElement('style');
      st.id = 'theme';
      d.head.appendChild(st);
    }
    if (st.textContent !== css) st.textContent = css;
    var lc = d.getElementById('layercss');
    if (lc && !lc.textContent) lc.textContent = sheetLayerCSS();
  }
  // light / dark switched in the page: the window follows
  new MutationObserver(function () {
    setTimeout(renderPopupOverlay, 300); // after the colour transition
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  function renderPopupOverlay() {
    if (!benPopupOpen()) return;
    var d = benPop.document;
    popupTheme(d);
    var m = d.getElementById('m');
    var layer = m && m.querySelector('.ben-sheet-layer');
    if (!m || !layer) return;
    var rects = class_permutation_type == 'none' ? sheetBarRects(m) : [];
    // the playhead (#o) is placed from these too
    d.getElementById('s')._rects = rects;
    layer._rects = rects;
    layer._anchors = {};
    layer.style.height = d.getElementById('mc').offsetHeight + 'px'; // not m.scrollHeight: that counts the layer too
    layer.style.display = class_permutation_type == 'none' ? '' : 'none';
    fillSheetLayer(layer, rects);
    updatePopupBar();
  }
  function updatePopupBar() {
    if (!benPopupOpen()) return;
    var d = benPop.document;
    var playing = !!(root.myGrooveUtils.isPlaying && root.myGrooveUtils.isPlaying());
    var p = d.getElementById('play');
    var l = d.getElementById('loop');
    var f = d.getElementById('follow');
    if (p && p._on !== playing) {
      p._on = playing;
      p.textContent = playing ? '■ Stop' : '▶ Play';
      p.className = playing ? 'on' : '';
    }
    var looping = !!loopRange();
    if (l) {
      l.className = looping ? 'on' : '';
      l.textContent = looping ? 'Looping' : 'Loop';
    }
    if (f) {
      f.className = class_follow_on ? 'on' : '';
      f.textContent = class_follow_on ? 'Editor follows' : 'Editor stays';
      f.title = FOLLOW_TITLE[class_follow_on ? 1 : 0];
      f.setAttribute('aria-pressed', String(class_follow_on));
    }
    var z = d.getElementById('zoomval');
    if (z) z.textContent = Math.round(class_sheet_zoom * 100) + '%';
    var b = d.getElementById('bpl');
    if (b && b.value !== String(getBarsPerLineSetting())) b.value = String(getBarsPerLineSetting());
  }
  // the window's own frame loop: playhead line, note highlight and Play button. It runs on the
  // window's clock, because the page behind it may be covered (and then its frames are paused).
  var class_pop_tick_gen = 0;
  function startPopupTick() {
    var gen = ++class_pop_tick_gen;
    var w = benPop;
    var tick = function () {
      if (gen !== class_pop_tick_gen || !benPopupOpen() || benPop !== w) return;
      w.requestAnimationFrame(tick);
      popupFrame();
    };
    w.requestAnimationFrame(tick);
  }
  var class_pop_was_playing = false;
  var class_pop_hl = null;
  function popupFrame() {
    var gu = root.myGrooveUtils;
    var d = benPop.document;
    var m = d.getElementById('m');
    var o = d.getElementById('o');
    var s = d.getElementById('s');
    if (!m || !o || !s) return;
    var playing = !!(gu.isPlaying && gu.isPlaying());
    if (playing !== class_pop_was_playing) {
      class_pop_was_playing = playing;
      updatePopupBar();
    }
    var ph = o.querySelector('.ph');
    var c = class_play_clock;
    var end = window.MIDI && MIDI.Player ? MIDI.Player.endTime : 0;
    if (!playing || !c || !end || class_metronome_count_in_is_playing || class_permutation_type != 'none') {
      if (ph) ph.style.display = 'none';
      if (class_pop_hl) class_pop_hl.classList.remove('highlighted');
      class_pop_hl = null;
      return;
    }
    var pct = c.pct + (performance.now() - c.wall) / end;
    if (pct >= 1) pct = gu.shouldMIDIRepeat ? pct % 1 : 0.99999;
    // the note being played, highlighted like in the page
    var on = document.querySelector('#svgTarget .abcr.highlighted');
    var twin = on && on.id ? m.querySelector('#' + CSS.escape(on.id)) : null;
    if (twin !== class_pop_hl) {
      if (class_pop_hl) class_pop_hl.classList.remove('highlighted');
      if (twin) twin.classList.add('highlighted');
      class_pop_hl = twin;
    }
    // the playhead line
    var pos = timelinePosition(pct);
    // the editor follows on this window's clock too: the page's own frames stop while this window covers it
    if (pos) followPlayingBar(pos.bar);
    var rects = s._rects || [];
    if (!s._layer || s._layer._rects !== rects) s._layer = { parentNode: m, _rects: rects, _anchors: {} };
    var entry = pos && class_play_timeline.find((t) => t.bar === pos.bar);
    var pts = entry && sheetBarAnchors(s._layer, pos.bar, entry.slots);
    var r = pos && rects[pos.bar];
    if (!pts || !r) return;
    var x = pts[pts.length - 1][1];
    for (var i = 0; i < pts.length - 1; i++) {
      if (pos.slot < pts[i + 1][0]) {
        var f = (pos.slot - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1);
        x = pts[i][1] + f * (pts[i + 1][1] - pts[i][1]);
        break;
      }
    }
    if (!ph) {
      ph = d.createElement('div');
      ph.className = 'ph';
      o.appendChild(ph);
    }
    ph.style.display = 'block';
    ph.style.height = r.bottom - r.top + 'px';
    ph.style.transform = 'translate(' + (x + m.offsetLeft - 1).toFixed(1) + 'px,' + (r.top + m.offsetTop) + 'px)';
    // keep the playing line in view
    if (s._lastLine !== r.top) {
      s._lastLine = r.top;
      var L = r.svg ? r.svg.getBoundingClientRect() : null;
      if (L && (L.top < 60 || L.bottom > benPop.innerHeight - 10)) r.svg.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  var BARS_PER_LINE_OPTIONS =
    '<option value="0">Bars/line: auto</option><option value="1">1 bar/line</option>' +
    '<option value="2">2 bars/line</option><option value="3">3 bars/line</option><option value="4">4 bars/line</option>' +
    '<option value="6">6 bars/line</option>';
  function setBarsPerLine(v) {
    try {
      localStorage.setItem('benBarsPerLine', String(v));
    } catch (e) {
      /* ignore */
    }
    var sel = document.getElementById('benBarsPerLine');
    if (sel) sel.value = String(v);
    setSheetZoom(1); // a zoom chosen for another layout says nothing about this one
    root.refresh_ABC();
  }

  // Follow: while playing, the editor scrolls along to the bar being played. Clicking a bar on the sheet
  // means you want to look at / work on that bar: following stops then (the Follow button turns it on again).
  var class_follow_on = true;
  var FOLLOW_TITLE = [
    'The editor stays where it is while playing. Click to let it scroll along to the bar being played.',
    'While playing, the editor scrolls along to the bar being played. Click to keep it where it is (clicking a bar on the sheet does that too).',
  ];
  function setFollow(on) {
    class_follow_on = !!on;
    if (on) class_follow_paused = false;
    updateSheetPin();
    updatePopupBar();
  }

  function getBarsPerLineSetting() {
    var v = 0;
    try {
      v = parseInt(localStorage.getItem('benBarsPerLine') || '0', 10) || 0;
    } catch (e) {
      /* ignore */
    }
    return v;
  }

  function updateSheetPin() {
    var div = document.getElementById('sheetMusicDiv');
    if (!div) return;
    div.classList.toggle('ben-pinned', class_sheet_pinned);
    var btn = document.getElementById('benSheetPin');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'benSheetPin';
      btn.onclick = function () {
        class_sheet_pinned = !class_sheet_pinned;
        try {
          localStorage.setItem('benSheetPinned', class_sheet_pinned ? '1' : '0');
        } catch (e) {
          /* ignore */
        }
        updateSheetPin();
      };
      div.appendChild(btn);
    }
    btn.className = class_sheet_pinned ? 'on' : '';
    var lay = document.getElementById('benSheetLayout');
    if (!lay) {
      lay = document.createElement('select');
      lay.id = 'benSheetLayout';
      lay.title = 'Where the sheet music goes';
      lay.innerHTML =
        '<option value="top">Sheet on top</option><option value="split">Sheet left</option>' +
        '<option value="split-right">Sheet right</option><option value="window">Sheet in own window</option>';
      lay.onchange = function () {
        setSheetLayout(lay.value);
      };
      div.appendChild(lay);
    }
    lay.value = class_sheet_layout;
    var handle = document.getElementById('benSheetResize');
    if (!handle) {
      handle = document.createElement('div');
      handle.id = 'benSheetResize';
      handle.title = 'Drag to make the sheet taller or shorter';
      div.appendChild(handle);
      handle.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var svgT = document.getElementById('svgTarget');
        var startY = e.clientY;
        var startH = svgT.getBoundingClientRect().height;
        handle.setPointerCapture(e.pointerId);
        var move = function (ev) {
          var h = Math.max(80, Math.min(window.innerHeight * 0.85, startH + ev.clientY - startY));
          document.documentElement.style.setProperty('--ben-sheet-maxh', Math.round(h) + 'px');
        };
        var up = function () {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', up);
          try {
            localStorage.setItem('benSheetMaxH', getComputedStyle(document.documentElement).getPropertyValue('--ben-sheet-maxh').trim());
          } catch (err) {
            /* ignore */
          }
          updateSheetPin();
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
      });
    }
    var bpl = document.getElementById('benBarsPerLine');
    if (!bpl) {
      bpl = document.createElement('select');
      bpl.id = 'benBarsPerLine';
      bpl.title = 'Bars per line in the sheet music';
      bpl.innerHTML = BARS_PER_LINE_OPTIONS;
      bpl.onchange = function () {
        setBarsPerLine(bpl.value);
      };
      div.appendChild(bpl);
    }
    bpl.value = String(getBarsPerLineSetting());
    var lb = document.getElementById('benSheetLoop');
    if (!lb) {
      lb = document.createElement('button');
      lb.id = 'benSheetLoop';
      lb.onclick = function () {
        root.toggleSheetLoop();
      };
      div.appendChild(lb);
    }
    var looping = !!loopRange();
    lb.className = looping ? 'on' : '';
    lb.innerHTML = '<i class="fa fa-repeat"></i> ' + (looping ? 'Looping' : 'Loop');
    var fb = document.getElementById('benSheetFollow');
    if (!fb) {
      fb = document.createElement('button');
      fb.id = 'benSheetFollow';
      fb.type = 'button';
      fb.onclick = function () {
        setFollow(!class_follow_on);
      };
      div.appendChild(fb);
    }
    fb.className = class_follow_on ? 'on' : '';
    fb.innerHTML = '<i class="fa fa-' + (class_follow_on ? 'crosshairs' : 'thumb-tack') + '"></i> ' + (class_follow_on ? 'Follow' : 'Stay');
    fb.title = FOLLOW_TITLE[class_follow_on ? 1 : 0];
    fb.setAttribute('aria-pressed', String(class_follow_on));
    fb.style.left = lb.offsetLeft + lb.offsetWidth + 6 + 'px';
    fb.style.top = lb.offsetTop + 'px';
    lb.title = looping
      ? 'Click a bar or drag the loop edges to choose which bars repeat. Click here to stop looping.'
      : 'Repeat bars: starts on the play-from bar, then click another bar or drag the loop edges';
    btn.title = class_sheet_pinned ? 'Sheet stays on screen while you scroll (click to unpin)' : 'Pin the sheet to the top while you scroll';
    btn.innerHTML = '<i class="fa fa-thumb-tack"></i>';
    var h = class_sheet_pinned ? div.offsetHeight : 0;
    document.documentElement.style.setProperty('--ben-sheet-h', h + 'px');
    document.documentElement.style.setProperty('--ben-header-h', headerBottom() + 'px');
  }

  // the top bar + player are fixed; the page itself scrolls underneath them
  function isSmallScreen() {
    return window.matchMedia('(max-width: 720px), (max-height: 520px)').matches;
  }
  function headerBottom() {
    var p = document.getElementById('midiPlayer');
    if (!p) return 0;
    if (isSmallScreen()) return p.offsetHeight; // only the sticky player stays on top
    return Math.max(0, Math.round(p.getBoundingClientRect().bottom));
  }

  var class_followed_bar = -1;
  // set when the user scrolls by hand during playback; following stays off until the next play
  var class_follow_paused = false;
  function pauseFollowByUser() {
    if (class_followed_bar !== -1) class_follow_paused = true;
  }
  window.addEventListener('wheel', pauseFollowByUser, { passive: true, capture: true });
  window.addEventListener('touchmove', pauseFollowByUser, { passive: true, capture: true });
  window.addEventListener('keydown', function (e) {
    if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End)$/.test(e.key)) pauseFollowByUser();
  }, true);

  // is the sheet music on screen in this window, scrolling along with the page?
  // (pinned/side-by-side sheets stay put, popped-out sheets live elsewhere)
  function sheetReadableInPage() {
    var sheet = document.getElementById('sheetMusicDiv');
    if (!sheet || document.documentElement.classList.contains('ben-popped')) return false;
    if (getComputedStyle(sheet).position === 'sticky' || getComputedStyle(sheet).position === 'fixed') return false;
    var R = sheet.getBoundingClientRect();
    return R.height > 0 && R.bottom > headerBottom() && R.top < window.innerHeight;
  }

  function followPlayingBar(bar) {
    if (bar === class_followed_bar) return;
    var starting = class_followed_bar === -1;
    class_followed_bar = bar;
    if (starting) class_follow_paused = false;
    if (class_follow_paused) return;
    if (document.documentElement.classList.contains('ben-pv')) return; // the phone editor follows by itself
    if (class_follow_on) phoneShowBar(bar);
    var card = document.getElementById('staff-container' + (bar + 1));
    // only move the page to the editor when that doesn't push the sheet you're reading off screen
    if (card && class_follow_on && !sheetReadableInPage()) {
      var C = card.getBoundingClientRect();
      var top = headerBottom() + (class_sheet_pinned ? document.getElementById('sheetMusicDiv').offsetHeight : 0);
      if (C.top < top || C.bottom > window.innerHeight) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    var svgTarget = document.getElementById('svgTarget');
    var layer = svgTarget && svgTarget.querySelector('.ben-sheet-layer');
    var r = layer && layer._rects && layer._rects[bar];
    if (r && svgTarget.scrollHeight > svgTarget.clientHeight + 2) {
      if (r.top < svgTarget.scrollTop || r.bottom > svgTarget.scrollTop + svgTarget.clientHeight)
        svgTarget.scrollTo({ top: Math.max(0, r.top - 8), behavior: 'smooth' });
    }
  }
  var pinResizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(pinResizeTimer);
    pinResizeTimer = setTimeout(updateSheetPin, 300);
  });

  // ---------------------------------------------------------------------
  // Drumsheet: "My grooves". Signed out: saved in this browser (localStorage). Signed in with Google:
  // saved online in the user's account (js/account.js, Firebase). Each groove is stored as its link
  // (query string), so it opens exactly like a shared link.
  // ---------------------------------------------------------------------
  var MY_KEY = 'benMyGrooves';
  var acct = null; // the account module, loaded only when needed
  function loadAccount() {
    if (!acct) acct = import('./account.js?v=1798663887');
    return acct;
  }
  function localLoad() {
    try {
      var a = JSON.parse(localStorage.getItem(MY_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) {
      return [];
    }
  }
  function localStore(list) {
    try {
      localStorage.setItem(MY_KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      alert('Could not save in this browser (private mode or storage full?). Use Share to keep the link instead.');
      return false;
    }
  }
  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  // one storage interface for both cases
  var store = {
    online: false,
    mod: null,
    list: async function () {
      return store.online ? store.mod.list() : localLoad();
    },
    save: async function (item) {
      if (store.online) return store.mod.save(item);
      var list = localLoad().filter((x) => x.id !== item.id);
      list.unshift(item);
      if (!localStore(list)) throw new Error('local storage failed');
    },
    remove: async function (id) {
      if (store.online) return store.mod.remove(id);
      localStore(localLoad().filter((x) => x.id !== id));
    },
  };
  root._benAccountStore = store; // internal: lets tests stand in for the account module
  function currentGrooveQuery() {
    var url = get_FullURLForPage();
    var i = url.indexOf('?');
    return i >= 0 ? url.slice(i) : '';
  }
  root.currentGrooveQuery = currentGrooveQuery; // the Library (js/library.js) shares the groove that is open
  function escapeHtml(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var myOpenId = null; // the saved groove that is open now (so Save suggests its name)
  var myCache = []; // last list shown
  var myEmailFormOpen = false;
  var myLastEmail = '';

  // move grooves saved in this browser into the account (asked once per sign-in)
  async function offerMoveLocal() {
    var local = localLoad();
    if (!local.length) return;
    if (!confirm('Move the ' + local.length + ' groove(s) saved in this browser into your account? Then they are on all your devices.'))
      return;
    var online = await store.mod.list();
    for (var g of local) {
      if (online.some((x) => x.q === g.q && x.name === g.name)) continue;
      await store.mod.save({ id: g.id || newId(), name: g.name, q: g.q, saved: g.saved || Date.now() });
    }
    localStore([]);
  }

  // signed in before? reconnect quietly (only then is Google contacted)
  (function () {
    var was = false;
    try {
      was = localStorage.getItem('benSignedIn') === '1';
    } catch (e) {
      /* ignore */
    }
    if (!was) return;
    loadAccount()
      .then(function (m) {
        store.mod = m;
        return m.restore();
      })
      .then(function (u) {
        store.online = !!u;
        updateStarButton();
        if (store.online) loadPrefsFromAccount();
      })
      .catch(function () {});
  })();
  function updateStarButton() {
    var b = document.getElementById('benMyGroovesBtn');
    if (b) b.classList.toggle('ben-signed-in', store.online);
  }

  root.showMyGrooves = function () {
    var dlg = document.getElementById('benMyGroovesDialog');
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.id = 'benMyGroovesDialog';
      dlg.innerHTML =
        '<div class="ben-dlg-card ben-my-card"><div class="ben-dlg-title">My grooves</div>' +
        '<div class="ben-my-account"></div>' +
        '<div class="ben-my-save"><input type="text" class="ben-my-name" placeholder="Name of this groove" maxlength="80">' +
        '<button class="ben-my-savebtn">Save</button></div>' +
        '<div class="ben-my-where"></div>' +
        '<div class="ben-my-list"></div>' +
        '<div class="ben-dlg-buttons ben-my-foot"><button class="ben-my-export">Export</button><button class="ben-my-import">Import</button>' +
        '<input type="file" accept=".json,application/json" class="ben-my-file" hidden><span style="flex:1"></span><button class="ben-dlg-cancel">Close</button></div></div>';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) dlg.style.display = 'none';
      });
      dlg.querySelector('.ben-dlg-cancel').onclick = function () {
        dlg.style.display = 'none';
      };
      var nameInput = dlg.querySelector('.ben-my-name');
      var saveNew = async function () {
        var name = nameInput.value.trim() || 'Groove ' + new Date().toLocaleDateString();
        var existing = myCache.find((g) => g.name.toLowerCase() === name.toLowerCase());
        if (existing && !confirm('"' + existing.name + '" already exists. Replace it with the current groove?')) return;
        var item = { id: existing ? existing.id : newId(), name: name, q: currentGrooveQuery(), saved: Date.now() };
        try {
          await store.save(item);
        } catch (e) {
          return renderList('Could not save: ' + (e.message || e), true);
        }
        myOpenId = item.id;
        window.benCount && window.benCount(store.online ? 'save-groove-online' : 'save-groove');
        renderList('Saved "' + name + '"');
      };
      dlg.querySelector('.ben-my-savebtn').onclick = saveNew;
      nameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') saveNew();
      });
      dlg.querySelector('.ben-my-export').onclick = async function () {
        var list = await store.list();
        if (!list.length) return alert('No saved grooves yet.');
        var blob = new Blob([JSON.stringify({ app: 'drumsheet', version: 1, grooves: list }, null, 1)], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'drumsheet-grooves-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 500);
      };
      var file = dlg.querySelector('.ben-my-file');
      dlg.querySelector('.ben-my-import').onclick = function () {
        file.value = '';
        file.click();
      };
      file.onchange = async function () {
        var f = file.files[0];
        if (!f) return;
        var data;
        try {
          data = JSON.parse(await f.text());
        } catch (e) {
          return alert('This is not a Drumsheet grooves file.');
        }
        var incoming = (data && data.grooves) || [];
        var have = await store.list();
        var added = 0;
        for (var g of incoming) {
          if (!g || typeof g.q !== 'string' || typeof g.name !== 'string') continue;
          if (have.some((x) => x.q === g.q && x.name === g.name)) continue;
          await store.save({ id: newId(), name: g.name.slice(0, 80), q: g.q, saved: g.saved || Date.now() });
          added++;
        }
        renderList(added + ' groove(s) imported');
      };
    }
    async function afterSignIn(how) {
      store.online = true;
      updateStarButton();
      loadPrefsFromAccount();
      window.benCount && window.benCount('sign-in-' + how);
      await offerMoveLocal();
    }
    async function ensureModule() {
      store.mod = await loadAccount();
      if (!store.mod.isConfigured()) throw new Error('Accounts are not available yet.');
      return store.mod;
    }
    function renderAccount() {
      var box = dlg.querySelector('.ben-my-account');
      var where = dlg.querySelector('.ben-my-where');
      var u = store.online && store.mod && store.mod.user();
      if (u) {
        var isPw = store.mod.method() === 'password';
        box.innerHTML =
          '<div class="ben-my-row"><span class="ben-my-who"><i class="fa fa-user-circle"></i> ' + escapeHtml(u.email || u.displayName || 'Signed in') + '</span>' +
          (isPw ? '<button class="ben-my-chpw">Change password</button>' : '') +
          '<button class="ben-my-signout">Sign out</button><button class="ben-my-delacct">Delete account</button></div>' +
          (isPw && !u.emailVerified
            ? '<div class="ben-my-verify"><i class="fa fa-envelope-o"></i> Please confirm your email: we sent you a link. ' +
              '<button class="ben-my-resend">Send again</button> <button class="ben-my-recheck">I confirmed it</button></div>'
            : '');
        where.innerHTML = '<i class="fa fa-cloud"></i> Saved in your account: on all your devices.';
        box.querySelector('.ben-my-delacct').onclick = async function () {
          await root.deleteMyAccount();
          renderList();
        };
        box.querySelector('.ben-my-signout').onclick = async function () {
          await store.mod.signOut();
          store.online = false;
          updateStarButton();
          renderList('Signed out');
        };
        var ch = box.querySelector('.ben-my-chpw');
        if (ch)
          ch.onclick = async function () {
            var cur = await askPassword('Current password');
            if (!cur) return;
            var n1 = await askPassword('New password (at least 8 characters)');
            if (!n1) return;
            if (n1.length < 8) return renderList('The new password needs at least 8 characters.', true);
            var n2 = await askPassword('New password again');
            if (n1 !== n2) return renderList('The two new passwords are not the same.', true);
            try {
              await store.mod.changePassword(cur, n1);
              renderList('Password changed');
            } catch (e) {
              renderList(store.mod.message(e), true);
            }
          };
        var rs = box.querySelector('.ben-my-resend');
        if (rs)
          rs.onclick = async function () {
            try {
              await store.mod.resendVerification();
              renderList('Email sent to ' + u.email);
            } catch (e) {
              renderList(store.mod.message(e), true);
            }
          };
        var rc = box.querySelector('.ben-my-recheck');
        if (rc)
          rc.onclick = async function () {
            await store.mod.reloadUser();
            renderList();
          };
        return;
      }
      box.innerHTML =
        '<div class="ben-my-row"><button class="ben-my-signin"><span class="ben-g">G</span> Sign in with Google</button>' +
        '<button class="ben-my-emailtoggle"><i class="fa fa-envelope-o"></i> Use email</button></div>' +
        '<form class="ben-my-emailform" hidden autocomplete="on">' +
        '<input type="email" name="email" autocomplete="username" placeholder="Email" required>' +
        '<input type="password" name="password" autocomplete="current-password" placeholder="Password (at least 8 characters)" required minlength="8">' +
        '<div class="ben-my-row"><button type="submit" class="ben-my-pwsignin">Sign in</button>' +
        '<button type="button" class="ben-my-pwsignup">Create account</button>' +
        '<button type="button" class="ben-my-forgot">Forgot password?</button></div></form>' +
        '<span class="ben-my-why">Optional: keeps your grooves safe and on all your devices. <a href="privacy.html" target="_blank">Privacy</a></span>';
      where.innerHTML =
        '<i class="fa fa-exclamation-circle"></i> Not signed in: saved in this browser only. Clearing your browser data deletes them. ' +
        'Sign in, or use Export to keep a backup.';
      var form = box.querySelector('.ben-my-emailform');
      // keep the email form open (and the email typed) when the dialog redraws after an error
      form.hidden = !myEmailFormOpen;
      form.email.value = myLastEmail;
      form.email.oninput = function () {
        myLastEmail = form.email.value;
      };
      box.querySelector('.ben-my-emailtoggle').onclick = function () {
        form.hidden = !form.hidden;
        myEmailFormOpen = !form.hidden;
        if (!form.hidden) form.email.focus();
      };
      var busy = function (on) {
        box.querySelectorAll('button').forEach((x) => (x.disabled = on));
      };
      box.querySelector('.ben-my-signin').onclick = async function () {
        busy(true);
        try {
          await ensureModule();
          var u2 = await store.mod.signIn();
          if (!u2) return;
          await afterSignIn('google');
          renderList('Signed in');
        } catch (e) {
          renderList('Sign-in failed: ' + (store.mod ? store.mod.message(e) : e.message || e), true);
        } finally {
          busy(false);
        }
      };
      form.onsubmit = async function (e) {
        e.preventDefault();
        busy(true);
        try {
          await ensureModule();
          await store.mod.signInEmail(form.email.value.trim(), form.password.value);
          await afterSignIn('email');
          renderList('Signed in');
        } catch (err) {
          renderList(store.mod ? store.mod.message(err) : err.message || err, true);
        } finally {
          busy(false);
        }
      };
      box.querySelector('.ben-my-pwsignup').onclick = async function () {
        if (!form.reportValidity()) return;
        busy(true);
        try {
          await ensureModule();
          await store.mod.signUpEmail(form.email.value.trim(), form.password.value);
          await afterSignIn('email-new');
          renderList('Account created. Check your inbox to confirm your email.');
        } catch (err) {
          renderList(store.mod ? store.mod.message(err) : err.message || err, true);
        } finally {
          busy(false);
        }
      };
      box.querySelector('.ben-my-forgot').onclick = async function () {
        var em = form.email.value.trim();
        if (!em) {
          form.email.focus();
          return renderList('Type your email first, then press "Forgot password?" again.', true);
        }
        busy(true);
        try {
          await ensureModule();
          await store.mod.resetPassword(em);
          renderList('If there is an account for ' + em + ', we sent a link to choose a new password.');
        } catch (err) {
          renderList(store.mod ? store.mod.message(err) : err.message || err, true);
        } finally {
          busy(false);
        }
      };
    }
    async function renderList(msg, isError) {
      renderAccount();
      var box = dlg.querySelector('.ben-my-list');
      var list;
      try {
        list = await store.list();
      } catch (e) {
        list = [];
        msg = 'Could not load your grooves: ' + (e.message || e);
        isError = true;
      }
      myCache = list;
      if (!list.length) {
        box.innerHTML = '<div class="ben-my-empty">No saved grooves yet. Give this one a name and press Save.</div>';
      } else {
        box.innerHTML = list
          .map(function (g) {
            var bars = (g.q.match(/Measures=(\d+)/) || [])[1];
            var d = new Date(g.saved);
            return (
              '<div class="ben-my-item' + (g.id === myOpenId ? ' ben-my-open' : '') + '" data-id="' + escapeHtml(g.id) + '">' +
              '<button class="ben-my-load" title="Open">' + escapeHtml(g.name) +
              '<small>' + (bars ? bars + (bars == 1 ? ' bar' : ' bars') + ' · ' : '') +
              // "10 Dec 2026" (the month as a word: 12/10 reads differently in the US and in Europe)
              d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + '</small></button>' +
              '<button class="ben-my-ren" title="Rename" aria-label="Rename ' + escapeHtml(g.name) + '"><i class="fa fa-pencil"></i></button>' +
              '<button class="ben-my-del" title="Delete" aria-label="Delete ' + escapeHtml(g.name) + '"><i class="fa fa-trash"></i></button></div>'
            );
          })
          .join('');
      }
      if (msg) {
        var t = document.createElement('div');
        t.className = 'ben-my-msg' + (isError ? ' ben-my-err' : '');
        t.textContent = msg;
        box.prepend(t);
        if (!isError) setTimeout(() => t.remove(), 2500);
      }
      box.querySelectorAll('.ben-my-item').forEach(function (row) {
        var id = row.dataset.id;
        var g = myCache.find((x) => x.id === id);
        row.querySelector('.ben-my-load').onclick = function () {
          root.loadNewGroove(g.q);
          myOpenId = id;
          dlg.querySelector('.ben-my-name').value = g.name;
          dlg.style.display = 'none';
        };
        row.querySelector('.ben-my-ren').onclick = async function () {
          var n = prompt('New name', g.name);
          if (!n || !n.trim()) return;
          await store.save({ id: g.id, name: n.trim().slice(0, 80), q: g.q, saved: g.saved || Date.now() });
          renderList();
        };
        row.querySelector('.ben-my-del').onclick = async function () {
          if (!confirm('Delete "' + g.name + '"?')) return;
          await store.remove(id);
          renderList();
        };
      });
    }
    var open = myCache.find((x) => x.id === myOpenId);
    var title = (document.getElementById('tuneTitle') || {}).value || '';
    dlg.querySelector('.ben-my-name').value = open ? open.name : title.trim();
    renderList();
    dlg.style.display = 'flex';
    if (window.innerWidth > 720) dlg.querySelector('.ben-my-name').focus();
  };

  // Ctrl/Cmd+S opens My grooves (instead of the browser's "save page")
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      root.showMyGrooves();
    }
  });
  // open My grooves straight away with #my-grooves (e.g. from the privacy page)
  if (location.hash === '#my-grooves') setTimeout(function () { root.showMyGrooves(); }, 800);

  // account deletion (button in My grooves)
  // small modal that asks for a password (never shown in plain text, never stored)
  function askPassword(label) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'ben-pw-ask';
      ov.innerHTML =
        '<form class="ben-dlg-card"><div class="ben-dlg-title"></div>' +
        '<input type="password" autocomplete="current-password" class="ben-my-name" style="width:100%;margin-top:10px">' +
        '<div class="ben-dlg-buttons"><button type="button" class="ben-dlg-cancel">Cancel</button><button type="submit" class="ben-dlg-go">OK</button></div></form>';
      ov.querySelector('.ben-dlg-title').textContent = label;
      document.body.appendChild(ov);
      var input = ov.querySelector('input');
      input.focus();
      var done = function (v) {
        ov.remove();
        resolve(v);
      };
      ov.querySelector('form').onsubmit = function (e) {
        e.preventDefault();
        done(input.value);
      };
      ov.querySelector('.ben-dlg-cancel').onclick = function () {
        done(null);
      };
    });
  }

  root.deleteMyAccount = async function () {
    if (!store.online || !store.mod) return alert('You are not signed in.');
    if (!confirm('Delete your Drumsheet account and ALL grooves and settings saved in it? This cannot be undone.')) return;
    try {
      await store.mod.deleteAccount(askPassword);
      store.online = false;
      updateStarButton();
      alert('Your account, all its grooves and its settings are deleted.');
    } catch (e) {
      alert('Could not delete the account: ' + (store.mod.message ? store.mod.message(e) : e.message || e));
    }
  };

  // Drumsheet: "What's new" card for returning users. Each update is shown once: it counts as
  // seen as soon as it appears (not only when closed), so it never comes back on the next visit.
  // ---------------------------------------------------------------------
  (function () {
    var SEEN = 'benSeenUpdate';
    function seen() {
      try {
        return parseInt(localStorage.getItem(SEEN) || '0', 10);
      } catch (e) {
        return 9999;
      }
    }
    function markSeen(id) {
      try {
        localStorage.setItem(SEEN, String(id));
      } catch (e) {
        /* ignore */
      }
    }
    function show(list, all) {
      var old = document.getElementById('benWhatsNew');
      if (old) old.remove();
      if (!list.length) return;
      var card = document.createElement('div');
      card.id = 'benWhatsNew';
      card.setAttribute('role', 'dialog');
      card.innerHTML =
        '<div class="ben-wn-head"><span><i class="fa fa-star"></i> What\'s new</span><button class="ben-wn-x" aria-label="Close">&times;</button></div>' +
        '<div class="ben-wn-body">' +
        list
          .map(function (u) {
            return '<div class="ben-wn-date">' + u.date + '</div><ul>' + u.items.map((i) => '<li>' + i + '</li>').join('') + '</ul>';
          })
          .join('') +
        '</div>' +
        '<div class="ben-wn-foot"><a href="javascript:void(0)" onclick="window.benOpenSuggestions && window.benOpenSuggestions()">' +
        '<i class="fa fa-lightbulb-o"></i> Got an idea? Suggest it</a>' +
        (all ? '' : '<button class="ben-wn-ok">Got it</button>') +
        '</div>';
      document.body.appendChild(card);
      var close = function () {
        markSeen(list[0].id > seen() ? list[0].id : seen());
        card.classList.add('out');
        setTimeout(() => card.remove(), 300);
      };
      card.querySelector('.ben-wn-x').onclick = close;
      var ok = card.querySelector('.ben-wn-ok');
      if (ok) ok.onclick = close;
    }
    import('./updates.js?v=1798663887')
      .then(function (m) {
        root.showWhatsNew = function () {
          show(m.UPDATES, true);
        };
        // returning visitors get every update they missed, each under its own date (newest
        // first; the card scrolls). A first visit gets nothing: news about features you haven't
        // seen yet would only cover the editor. From now on, newer updates count as news.
        if (seen() === 0 && m.UPDATES.length) {
          if (window.parent === window) markSeen(Math.max.apply(null, m.UPDATES.map((u) => u.id)));
          return;
        }
        var fresh = m.UPDATES.filter((u) => u.id > seen());
        // not inside another page (the Drumhof teacher page, the practice app): there it would cover
        // the editor. It isn't marked as seen either, so it still shows on drumsheet.app itself.
        if (fresh.length && window.parent === window)
          setTimeout(function () {
            show(fresh, false);
            markSeen(fresh[0].id); // shown once is enough, even if it is never closed
          }, 1500);
      })
      .catch(function () {});
  })();

  // Drumsheet: a link pasted into the title/author/comment box is not put there (it would show up
  // as a huge line on the sheet music); a short note explains it. Nothing else changes.
  ['tuneTitle', 'tuneAuthor', 'tuneComments'].forEach(function (id) {
    var box = document.getElementById(id);
    if (!box) return;
    box.addEventListener('paste', function (e) {
      var t = ((e.clipboardData || window.clipboardData) || { getData: () => '' }).getData('text') || '';
      if (!/^\s*https?:\/\//i.test(t)) return;
      e.preventDefault();
      var note = document.createElement('div');
      note.className = 'ben-paste-note';
      note.textContent = 'That looks like a link. Type a name here instead (or leave it empty).';
      box.insertAdjacentElement('afterend', note);
      setTimeout(() => note.remove(), 3500);
    });
  });

  // Drumsheet: tap tempo. Tap the TAP button (or press T) in time; the BPM follows the average of the last taps.
  // ---------------------------------------------------------------------
  (function () {
    var taps = [];
    function tap() {
      var now = performance.now();
      if (taps.length && now - taps[taps.length - 1] > 2000) taps = []; // a pause starts a new count
      taps.push(now);
      if (taps.length > 8) taps.shift();
      var btn = document.getElementById('benTapTempo');
      if (btn) {
        btn.classList.remove('ben-tap-flash');
        void btn.offsetWidth;
        btn.classList.add('ben-tap-flash');
      }
      if (taps.length < 2) return;
      var avg = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
      var bpm = Math.round(60000 / avg);
      bpm = Math.max(30, Math.min(300, bpm));
      root.myGrooveUtils.setTempo(bpm);
    }
    var tries = 0;
    function addButton() {
      var field = document.querySelector('#midiPlayer .tempoTextField');
      // the player is built right after load; stop looking after ~12 s instead of polling forever
      if (!field) return ++tries < 40 ? setTimeout(addButton, 300) : undefined;
      if (document.getElementById('benTapTempo')) return;
      var btn = document.createElement('button');
      btn.id = 'benTapTempo';
      btn.type = 'button';
      btn.textContent = 'TAP';
      btn.title = 'Tap tempo: tap in time (or press T)';
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        tap();
      });
      field.parentNode.insertBefore(btn, field.nextSibling);
    }
    addButton();
    document.addEventListener('keydown', function (e) {
      if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var el = document.activeElement;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
        tap();
      }
    });
  })();

  // Ben: touch long-press = right-click (iPhone has no right-click / contextmenu)
  // ---------------------------------------------------------------------
  (function () {
    var timer = null;
    var startXY = null;
    var suppressClickUntil = 0;
    var suppressNativeMenuUntil = 0;
    var CELL = '.hi-hat, .snare, .kick, .tom, .sticking, .hh-label, .snare-label, .kick-label, .tom-label, .stickings-label';
    document.addEventListener(
      'pointerdown',
      function (e) {
        if (e.pointerType !== 'touch') return;
        var cell = e.target.closest && e.target.closest(CELL);
        if (!cell) return;
        startXY = [e.clientX, e.clientY];
        clearTimeout(timer);
        timer = setTimeout(function () {
          timer = null;
          suppressClickUntil = Date.now() + 700;
          suppressNativeMenuUntil = Date.now() + 1000;
          if (navigator.vibrate) navigator.vibrate(15);
          cell.dispatchEvent(
            new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: startXY[0], clientY: startXY[1], button: 2 })
          );
        }, 450);
      },
      true
    );
    var cancel = function (e) {
      if (!timer) return;
      if (e.type === 'pointermove' && startXY && Math.hypot(e.clientX - startXY[0], e.clientY - startXY[1]) < 10) return;
      clearTimeout(timer);
      timer = null;
    };
    ['pointerup', 'pointercancel', 'pointermove'].forEach((t) => document.addEventListener(t, cancel, true));
    document.addEventListener(
      'click',
      function (e) {
        if (Date.now() < suppressClickUntil && e.target.closest && e.target.closest(CELL)) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true
    );
    document.addEventListener(
      'contextmenu',
      function (e) {
        // Android also fires its own long-press menu event: ignore it after ours
        if (e.isTrusted && Date.now() < suppressNativeMenuUntil) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true
    );
  })();

  // ---------------------------------------------------------------------
  // Drumsheet: what a tapped snare cell adds (normal / accent / ghost). Chosen at the top of the
  // snare row's menu, remembered in this browser. Notes already in a groove never change.
  // ---------------------------------------------------------------------
  var SNARE_TAP_MODES = [
    ['normal', 'Normal'],
    ['accent', 'Accent'],
    ['ghost', 'Ghost'],
  ];
  function isSnareTapMode(v) {
    return SNARE_TAP_MODES.some((m) => m[0] === v);
  }
  var class_snare_tap_mode = 'normal';
  try {
    var savedTap = localStorage.getItem('benSnareTap');
    if (isSnareTapMode(savedTap)) class_snare_tap_mode = savedTap;
  } catch (e) {
    /* no browser storage (e.g. private mode): normal, and a choice lasts for this visit */
  }
  function snareTapMode() {
    return class_snare_tap_mode;
  }
  root.getSnareTapMode = snareTapMode;
  // keep: false when the value came from the account (no need to send it back)
  root.setSnareTapMode = function (mode, keep) {
    if (!isSnareTapMode(mode)) return;
    class_snare_tap_mode = mode;
    try {
      localStorage.setItem('benSnareTap', mode);
    } catch (e) {
      /* ignore */
    }
    renderSnareTapRow();
    if (keep !== false) savePrefsToAccount();
  };

  // Signed in: the setting also lives in the account (users/{uid}/settings/prefs), so it follows
  // you to other devices. If the account can't take it (e.g. offline, or database rules without
  // settings), the browser copy above is simply all there is: nothing breaks.
  function savePrefsToAccount() {
    if (!store.online || !store.mod || !store.mod.savePrefs) return;
    store.mod.savePrefs({ snareTap: class_snare_tap_mode }).catch(function (e) {
      console.warn('Drumsheet: settings not saved in the account', e && e.code ? e.code : e);
    });
  }
  // on sign-in: the account's choice wins; an account without settings gets this browser's
  async function loadPrefsFromAccount() {
    if (!store.online || !store.mod || !store.mod.getPrefs) return;
    try {
      var prefs = await store.mod.getPrefs();
      if (prefs && isSnareTapMode(prefs.snareTap)) root.setSnareTapMode(prefs.snareTap, false);
      else savePrefsToAccount();
    } catch (e) {
      console.warn('Drumsheet: settings not read from the account', e && e.code ? e.code : e);
    }
  }
  root.loadPrefsFromAccount = loadPrefsFromAccount;
  function renderSnareTapRow() {
    var menu = document.getElementById('snareLabelContextMenu');
    if (!menu) return;
    var row = menu.querySelector('.ben-tap-row');
    if (!row) {
      row = document.createElement('li');
      row.className = 'ben-tap-row';
      row.innerHTML =
        '<span class="ben-tap-label">Tap adds</span><span class="ben-tap-opts">' +
        SNARE_TAP_MODES.map((m) => '<button type="button" data-mode="' + m[0] + '">' + m[1] + '</button>').join('') +
        '</span>';
      // the row itself is not a menu action: clicks between the buttons do nothing
      row.addEventListener('click', function (e) {
        e.stopPropagation();
        var b = e.target.closest && e.target.closest('button[data-mode]');
        if (!b) return;
        root.setSnareTapMode(b.getAttribute('data-mode'));
        root.myGrooveUtils.hideContextMenu(menu);
      });
      menu.insertBefore(row, menu.firstChild);
    }
    var mode = snareTapMode();
    row.querySelectorAll('button[data-mode]').forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    row.title = 'What tapping an empty snare cell adds. Notes already in the groove stay as they are.';
  }
  renderSnareTapRow();

  // Ben: keep popup menus inside the screen (phones)
  var originalShowContextMenu = root.myGrooveUtils.showContextMenu;
  root.myGrooveUtils.showContextMenu = function (menu) {
    var ret = originalShowContextMenu.apply(this, arguments);
    if (menu && menu.getBoundingClientRect) {
      var r = menu.getBoundingClientRect();
      var left = Math.min(Math.max(8, r.left), window.innerWidth - r.width - 8);
      var top = Math.min(Math.max(8, r.top), window.innerHeight - r.height - 8);
      menu.style.left = Math.max(8, left) + 'px';
      menu.style.top = Math.max(8, top) + 'px';
    }
    return ret;
  };

  // ---------------------------------------------------------------------
  // Ben: title / author / comment only matter for print & download, so they
  // live in a small dialog that opens when you print or download.
  // ---------------------------------------------------------------------
  function sheetDetailsDialog(actionLabel, onGo) {
    var fields = document.getElementById('sheetMusicTextFields');
    var dlg = document.getElementById('benDetailsDialog');
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.id = 'benDetailsDialog';
      dlg.innerHTML =
        '<div class="ben-dlg-card"><div class="ben-dlg-title">Sheet details</div>' +
        '<div class="ben-dlg-sub">Optional: shown on top of the printed / downloaded sheet.</div>' +
        '<div class="ben-dlg-fields"></div>' +
        '<label class="ben-dlg-tempo"><input type="checkbox"> <span></span></label>' +
        '<div class="ben-dlg-buttons"><button class="ben-dlg-cancel">Cancel</button></div></div>';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) dlg.style.display = 'none';
      });
      dlg.querySelector('.ben-dlg-cancel').onclick = function () {
        dlg.style.display = 'none';
      };
    }
    if (fields && fields.parentNode !== dlg.querySelector('.ben-dlg-fields')) dlg.querySelector('.ben-dlg-fields').appendChild(fields);
    var tempoBox = dlg.querySelector('.ben-dlg-tempo input');
    tempoBox.checked = wantExportTempo();
    tempoBox.onchange = function () {
      try {
        localStorage.setItem('benPrintTempo', tempoBox.checked ? '1' : '0');
      } catch (e) {
        /* ignore */
      }
    };
    dlg.querySelector('.ben-dlg-tempo span').innerHTML = 'Tempo above the first bar (&#9833; = ' + root.myGrooveUtils.getTempo() + ')';
    // actionLabel/onGo may be a single action or a list of [label, fn] pairs
    var actions = Array.isArray(actionLabel) ? actionLabel : [[actionLabel, onGo]];
    var box = dlg.querySelector('.ben-dlg-buttons');
    box.querySelectorAll('.ben-dlg-go').forEach((b) => b.remove());
    actions.forEach(function (a) {
      var go = document.createElement('button');
      go.className = 'ben-dlg-go';
      go.textContent = a[0];
      go.onclick = function () {
        dlg.style.display = 'none';
        root.refresh_ABC();
        setTimeout(a[1], 50);
      };
      box.appendChild(go);
    });
    dlg.style.display = 'flex';
    var first = document.getElementById('tuneTitle');
    if (first && window.innerWidth > 720) first.focus();
  }
  // Ben: print on A4 portrait, 2 bars per line, only the sheet music
  root._benPrintLayout = false;
  // a small, friendly thank-you after a print or download (at most once per visit)
  function benThanks() {
    try {
      if (sessionStorage.getItem('benThanked')) return;
      sessionStorage.setItem('benThanked', '1');
    } catch (e) {
      /* ignore */
    }
    var t = document.createElement('div');
    t.id = 'benThanks';
    t.innerHTML =
      '<span>Sheet ready! Drumsheet is free, so a coffee is always welcome.</span>' +
      '<a href="https://ko-fi.com/gladinathor" target="_blank" rel="noopener">&#9749; Buy me a coffee</a>' +
      '<button aria-label="Close">&times;</button>';
    t.querySelector('button').onclick = function () {
      t.remove();
    };
    document.body.appendChild(t);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () {
        t.remove();
      }, 400);
    }, 6000);
  }

  // the tempo goes above the first bar of a printed / downloaded sheet (unless switched off in the dialog)
  function wantExportTempo() {
    try {
      return localStorage.getItem('benPrintTempo') !== '0';
    } catch (e) {
      return true;
    }
  }
  function exportLayout(on) {
    root._benPrintLayout = on;
    root.myGrooveUtils.benExportTempo = on && wantExportTempo() ? root.myGrooveUtils.getTempo() : 0;
    root.refresh_ABC();
  }

  function printSheetPortrait() {
    exportLayout(true);
    var svgs = Array.prototype.map
      .call(document.querySelectorAll('#svgTarget svg'), function (el) {
        return el.outerHTML;
      })
      .join('\n');
    exportLayout(false);
    var title = (document.getElementById('tuneTitle') || {}).value || 'Drumsheet';
    var html =
      '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' +
      title.replace(/</g, '&lt;') +
      '</title><style>@page{size:A4 portrait;margin:14mm}html,body{margin:0;background:#fff}' +
      'svg{display:block;width:100%;height:auto;margin:0 0 4mm}</style></head><body>' +
      svgs +
      '</body></html>';
    var frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(frame);
    frame.onload = function () {
      setTimeout(function () {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        window.benCount && window.benCount('print-pdf');
        benThanks();
        setTimeout(function () {
          frame.remove();
        }, 2000);
      }, 100);
    };
    frame.srcdoc = html;
  }
  root.printMusic = function () {
    sheetDetailsDialog('Print', printSheetPortrait);
    var sub = document.querySelector('#benDetailsDialog .ben-dlg-sub');
    if (sub) sub.textContent = 'Optional: shown on top of the printed sheet.';
  };
  root.DownloadAnchorClick = function () {
    sheetDetailsDialog([
      ['PDF (via print)', function () { printSheetPortrait(); }],
      ['PNG image', function () { exportPngImage(); }],
      ['Audio (WAV)', function () { exportAudioWav(); }],
      ['MIDI file', function () { root.MIDISaveAs(); }],
    ]);
    var sub = document.querySelector('#benDetailsDialog .ben-dlg-sub');
    if (sub)
      sub.textContent =
        'Optional: shown on top of the sheet. PDF opens the print window: choose "Save as PDF" there. Audio plays the groove 4 times, with the metronome if it is on.';
  };

  // Ben: one PNG with all lines of the sheet, on a white background (2 bars per line like print)
  function exportPngImage() {
    exportLayout(true);
    var svgs = Array.prototype.slice.call(document.querySelectorAll('#svgTarget svg')).map((el) => el.cloneNode(true));
    exportLayout(false);
    var W = 1600;
    var pad = 40;
    var parts = svgs
      .map(function (el) {
        var vb = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        if (vb.length !== 4 || !vb[2]) return null;
        var h = Math.round((vb[3] * (W - 2 * pad)) / vb[2]);
        el.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        el.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
        el.setAttribute('width', W - 2 * pad);
        el.setAttribute('height', h);
        return { svg: new XMLSerializer().serializeToString(el), h: h };
      })
      .filter(Boolean);
    if (!parts.length) return;
    var H = parts.reduce((a, p) => a + p.h + 16, 2 * pad);
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var g = canvas.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    var y = pad;
    var load = parts.map(function (p) {
      return new Promise(function (resolve) {
        var img = new Image();
        var url = URL.createObjectURL(new Blob([p.svg], { type: 'image/svg+xml' }));
        img.onload = function () {
          resolve({ img: img, h: p.h, url: url });
        };
        img.onerror = function () {
          resolve(null);
        };
        img.src = url;
      });
    });
    Promise.all(load).then(function (imgs) {
      imgs.forEach(function (it, i) {
        if (it) {
          g.drawImage(it.img, pad, y, W - 2 * pad, it.h);
          URL.revokeObjectURL(it.url);
        }
        y += parts[i].h + 16;
      });
      canvas.toBlob(function (blob) {
        var a = document.createElement('a');
        var title = ((document.getElementById('tuneTitle') || {}).value || 'drumsheet').trim().replace(/[^\w\- ]+/g, '');
        a.href = URL.createObjectURL(blob);
        a.download = (title || 'drumsheet') + '.png';
        document.body.appendChild(a);
        a.click();
        window.benCount && window.benCount('download-png');
        benThanks();
        setTimeout(function () {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 4000);
      }, 'image/png');
    });
  }
  root.exportPngImage = exportPngImage;

  // Ben: render the groove to a WAV file in the browser (same drum samples as playback)
  function exportAudioWav() {
    var repeats = 4;
    root._benExportAll = true;
    var midiUrl;
    try {
      midiUrl = createMidiUrlFromClickableUI('our_MIDI');
    } finally {
      root._benExportAll = false;
    }
    var bin = atob(midiUrl.split('base64,')[1]);
    var events = new Replayer(MidiFile(bin), 1).getData();
    var hits = [];
    var t = 0;
    events.forEach(function (ev) {
      t += ev[1] / 1000;
      var e = ev[0].event;
      if (e.subtype === 'noteOn' && e.velocity > 0) hits.push([t, e.noteNumber, e.velocity]);
    });
    var loopLen = t;
    if (!hits.length || loopLen <= 0) {
      alert('Nothing to export: the groove is empty.');
      return;
    }
    var font = (window.MIDI && MIDI.Soundfont && (MIDI.Soundfont.gunshot || MIDI.Soundfont[Object.keys(MIDI.Soundfont)[0]])) || {};
    var sr = 44100;
    var total = loopLen * repeats + 2;
    var ctx = new OfflineAudioContext(2, Math.ceil(total * sr), sr);
    var notes = Array.from(new Set(hits.map((h) => h[1])));
    Promise.all(
      notes.map(function (n) {
        var key = MIDI.noteToKey[n];
        var data = key && font[key];
        if (!data) return Promise.resolve([n, null]);
        return fetch(data)
          .then((r) => r.arrayBuffer())
          .then((buf) => ctx.decodeAudioData(buf))
          .then((ab) => [n, ab])
          .catch(() => [n, null]);
      })
    )
      .then(function (decoded) {
        var buffers = {};
        decoded.forEach((d) => (buffers[d[0]] = d[1]));
        for (var r = 0; r < repeats; r++) {
          hits.forEach(function (h) {
            var b = buffers[h[1]];
            if (!b) return;
            var src = ctx.createBufferSource();
            src.buffer = b;
            var g = ctx.createGain();
            g.gain.value = Math.min(1, h[2] / 127);
            src.connect(g);
            g.connect(ctx.destination);
            src.start(r * loopLen + h[0]);
          });
        }
        return ctx.startRendering();
      })
      .then(function (audio) {
        var blob = audioBufferToWav(audio);
        var a = document.createElement('a');
        var title = ((document.getElementById('tuneTitle') || {}).value || 'drumsheet').trim().replace(/[^\w\- ]+/g, '');
        a.href = URL.createObjectURL(blob);
        a.download = (title || 'drumsheet') + '.wav';
        document.body.appendChild(a);
        a.click();
        window.benCount && window.benCount('download-wav');
        benThanks();
        setTimeout(function () {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 4000);
      })
      .catch(function (err) {
        alert('Sorry, the audio export failed: ' + err);
      });
  }
  root.exportAudioWav = exportAudioWav;

  function audioBufferToWav(audio) {
    var ch = audio.numberOfChannels;
    var len = audio.length;
    var peak = 0;
    var chans = [];
    for (var c = 0; c < ch; c++) {
      chans.push(audio.getChannelData(c));
      for (var i = 0; i < len; i++) peak = Math.max(peak, Math.abs(chans[c][i]));
    }
    var norm = peak > 0.98 ? 0.98 / peak : 1; // avoid clipping when many notes hit together
    var buf = new ArrayBuffer(44 + len * ch * 2);
    var v = new DataView(buf);
    var w = (o, str) => str.split('').forEach((x, k) => v.setUint8(o + k, x.charCodeAt(0)));
    w(0, 'RIFF');
    v.setUint32(4, 36 + len * ch * 2, true);
    w(8, 'WAVE');
    w(12, 'fmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, ch, true);
    v.setUint32(24, audio.sampleRate, true);
    v.setUint32(28, audio.sampleRate * ch * 2, true);
    v.setUint16(32, ch * 2, true);
    v.setUint16(34, 16, true);
    w(36, 'data');
    v.setUint32(40, len * ch * 2, true);
    var o = 44;
    for (var j = 0; j < len; j++)
      for (var k = 0; k < ch; k++) {
        var x = Math.max(-1, Math.min(1, chans[k][j] * norm));
        v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true);
        o += 2;
      }
    return new Blob([buf], { type: 'audio/wav' });
  }

  var originalABCHighlight = root.myGrooveUtils.highlightNoteInABCSVGFromPercentComplete;
  root.myGrooveUtils.highlightNoteInABCSVGFromPercentComplete = function (percentComplete) {
    if (class_permutation_type != 'none' || !class_play_timeline.length)
      return originalABCHighlight(percentComplete);
    var pos = timelinePosition(percentComplete);
    var map = root.myGrooveUtils.note_mapping_array;
    if (!pos || !map) return;
    var mapIdx = (class_bar_map_start[pos.bar] || 0) + Math.floor(pos.slot + 1e-6);
    var real = -1;
    for (var i = 0; i <= mapIdx && i < map.length; i++) if (map[i]) real++;
    // Ben: called every frame by the play clock; rewriting the same highlight makes the browser
    // re-check the sheet's styles each frame for nothing
    if (real === root.myGrooveUtils.abcNoteNumCurrentlyHighlighted && real >= 0) return;
    root.myGrooveUtils.highlightNoteInABCSVGByIndex(real);
  };

  // ---------------------------------------------------------------------
  // Ben: play clock. The highlights used to move only when a note sounded, so they
  // stood still over rests. Every note event re-syncs this clock; in between, a
  // frame loop moves the grid highlight and a playhead line on the sheet.
  // ---------------------------------------------------------------------
  var class_play_clock = null; // {pct, wall}: share of the MIDI played at that wall-clock time
  var class_play_shown = -1;
  var class_play_raf = 0;

  function playClockSync(pct) {
    class_play_clock = { pct: pct, wall: performance.now() };
    if (!class_play_raf) class_play_raf = requestAnimationFrame(playClockTick);
  }

  function playClockNote(noteType, pct) {
    if (noteType == 'clear' || pct < 0) playClockStop();
    else if (noteType != 'complete' && !class_metronome_count_in_is_playing) playClockSync(pct);
  }

  function playClockStop() {
    if (root.benOnPlayPos && class_play_clock) root.benOnPlayPos(null);
    class_play_clock = null;
    class_play_shown = -1;
    if (class_play_raf) cancelAnimationFrame(class_play_raf);
    class_play_raf = 0;
    var ph = document.querySelector('#svgTarget .ben-sheet-playhead');
    if (ph) ph.remove();
  }

  function playClockTick() {
    class_play_raf = 0;
    var gu = root.myGrooveUtils;
    var c = class_play_clock;
    var end = window.MIDI && MIDI.Player ? MIDI.Player.endTime : 0;
    if (!c || !end || !(gu.isPlaying && gu.isPlaying()) || class_metronome_count_in_is_playing) {
      if (!(gu.isPlaying && gu.isPlaying())) playClockStop();
      else class_play_raf = requestAnimationFrame(playClockTick);
      return;
    }
    var pct = c.pct + (performance.now() - c.wall) / end;
    if (pct >= 1) pct = gu.shouldMIDIRepeat ? pct % 1 : 0.99999;
    // small timer jitter must not move the highlight backwards
    if (pct < class_play_shown && class_play_shown - pct < 0.02) pct = class_play_shown;
    class_play_shown = pct;
    hilight_note('clock', pct);
    if (root.benOnPlayPos && class_permutation_type == 'none') {
      var tp = timelinePosition(pct);
      if (tp) root.benOnPlayPos({ bar: tp.bar, frac: tp.slot / tp.slots });
    }
    gu.highlightNoteInABCSVGFromPercentComplete(pct);
    updateSheetPlayhead(pct);
    class_play_raf = requestAnimationFrame(playClockTick);
  }

  // x positions (in the sheet layer) of the notes of a bar, keyed by their slot, for the playhead
  function sheetBarAnchors(layer, bar, slots) {
    layer._anchors = layer._anchors || {};
    if (layer._anchors[bar]) return layer._anchors[bar];
    var r = layer._rects && layer._rects[bar];
    var map = root.myGrooveUtils.note_mapping_array;
    if (!r || !map) return null;
    var svgTarget = layer.parentNode;
    var T = svgTarget.getBoundingClientRect();
    var start = class_bar_map_start[bar] || 0;
    var k = -1;
    for (var i = 0; i < start && i < map.length; i++) if (map[i]) k++;
    var pts = [];
    for (var j = 0; j < slots && start + j < map.length; j++) {
      if (!map[start + j]) continue;
      k++;
      var el = svgTarget.querySelector('#abcNoteNum_' + root.myGrooveUtils.grooveUtilsUniqueIndex + '_' + k);
      if (!el) continue;
      var er = el.getBoundingClientRect();
      pts.push([j, er.left + er.width / 2 - T.left]);
    }
    // the bar's own edges (a bar at the start of a line begins after the clef / time signature)
    var left = r.first ? Math.max(r.left, Math.min(r.left + 60, pts.length ? pts[0][1] : r.left + 60)) : r.left + 6;
    if (!pts.length || pts[0][0] > 0) pts.unshift([0, pts.length ? Math.min(left, pts[0][1]) : left]);
    pts.push([slots, r.right]);
    layer._anchors[bar] = pts;
    return pts;
  }

  function updateSheetPlayhead(pct) {
    var layer = document.querySelector('#svgTarget .ben-sheet-layer');
    if (!layer || class_permutation_type != 'none' || !class_play_timeline.length) return;
    var pos = timelinePosition(pct);
    if (!pos) return;
    var entry = class_play_timeline.find((t) => t.bar === pos.bar);
    var pts = entry && sheetBarAnchors(layer, pos.bar, entry.slots);
    var r = layer._rects && layer._rects[pos.bar];
    if (!pts || !r) return;
    var x = pts[pts.length - 1][1];
    for (var i = 0; i < pts.length - 1; i++) {
      if (pos.slot < pts[i + 1][0]) {
        var f = (pos.slot - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1);
        x = pts[i][1] + f * (pts[i + 1][1] - pts[i][1]);
        break;
      }
    }
    var ph = layer.querySelector('.ben-sheet-playhead');
    if (!ph) {
      ph = document.createElement('div');
      ph.className = 'ben-sheet-playhead';
      layer.appendChild(ph);
    }
    ph.style.transform = 'translate(' + (x - 1).toFixed(1) + 'px,' + r.top + 'px)';
    ph.style.height = r.bottom - r.top + 'px';
  }

  // re-sync on every note event; start / stop with playback
  (function () {
    var gu = root.myGrooveUtils;
    var origStart = gu.startMIDI_playback;
    gu.startMIDI_playback = function () {
      var wasPlaying = gu.isPlaying && gu.isPlaying();
      var resuming = gu.isMIDIPaused;
      var ret = origStart.apply(this, arguments);
      if (!wasPlaying) {
        if (resuming) class_play_clock = null; // wait for the next note to know where we are
        else playClockSync(0);
      }
      return ret;
    };
    var origPause = gu.pauseMIDI_playback;
    if (origPause)
      gu.pauseMIDI_playback = function () {
        var ret = origPause.apply(this, arguments);
        class_play_clock = null;
        return ret;
      };
  })();

  // "+" button: choose between a copy of the last bar or an empty bar
  function closeAddBarMenu() {
    var menu = document.getElementById('benAddBarMenu');
    if (menu) menu.remove();
    document.removeEventListener('pointerdown', addBarMenuOutside, true);
    document.removeEventListener('keydown', addBarMenuKey, true);
  }
  // a click/tap outside the menu, or Escape, closes it
  function addBarMenuOutside(e) {
    var menu = document.getElementById('benAddBarMenu');
    if (menu && !menu.contains(e.target)) closeAddBarMenu();
  }
  function addBarMenuKey(e) {
    if (e.key === 'Escape') closeAddBarMenu();
  }
  root.closeAddBarMenu = closeAddBarMenu;

  root.addMeasureButtonClick = function (event) {
    closeAddBarMenu();
    var menu = document.createElement('div');
    menu.id = 'benAddBarMenu';
    menu.className = 'ben-add-bar-menu';
    menu.innerHTML =
      '<button onclick="myGrooveWriter.addBar(\'copy\')"><i class="fa fa-clone"></i> Copy of last bar</button>' +
      '<button onclick="myGrooveWriter.addBar(\'empty\')"><i class="fa fa-square-o"></i> Empty bar</button>' +
      '<button onclick="myGrooveWriter.closeAddBarMenu()">Cancel</button>';
    var x = event && event.clientX ? event.clientX : window.innerWidth / 2;
    var y = event && event.clientY ? event.clientY : window.innerHeight / 2;
    document.body.appendChild(menu);
    var mr = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x - mr.width / 2, window.innerWidth - mr.width - 8)) + 'px';
    var top = y + 12;
    if (top + mr.height > window.innerHeight - 8) top = Math.max(8, y - mr.height - 12); // open upwards
    menu.style.top = top + 'px';
    // added after this click has finished, so the click that opened it doesn't close it
    setTimeout(function () {
      document.addEventListener('pointerdown', addBarMenuOutside, true);
      document.addEventListener('keydown', addBarMenuKey, true);
    }, 0);
  };

  root.closeMeasureButtonClick = function (measureNum) {
    root.deleteBar(measureNum - 1);
  };

  // public function
  // function to create HTML for the music staff and notes.   We usually want more than one of these
  // baseIndex is the index for the css labels "staff-container1, staff-container2"
  // indexStartForNotes is the index for the note ids.
  root.HTMLforStaffContainer = function (baseindex, indexStartForNotes) {
    return _view.buildStaffContainerHTML(baseindex, indexStartForNotes, {
      notesPerMeasure: class_notes_per_measure,
      numBeatsPerMeasure: class_num_beats_per_measure,
      noteValuePerMeasure: class_note_value_per_measure,
      numberOfMeasures: class_number_of_measures,
      noteGrouping: root.myGrooveUtils.noteGroupingSize(
        class_notes_per_measure,
        class_num_beats_per_measure,
        class_note_value_per_measure
      ),
    });
  };

  // a click on a permutation option checkbox
  root.permutationOptionClick = function (event) {
    var optionId = event.target.id;
    var checkbox = document.getElementById(optionId);
    var OnElseOff = checkbox.checked;

    for (var i = 1; i < 5; i++) {
      var subOption = optionId + '_sub' + i;

      checkbox = document.getElementById(subOption);
      if (checkbox) checkbox.checked = OnElseOff;
    }

    root.refresh_ABC();
  };

  // a click on a permutation sub option checkbox
  root.permutationSubOptionClick = function (event) {
    var optionId = event.target.id;
    var checkbox = document.getElementById(optionId);
    var OnElseOff = checkbox.checked;

    if (OnElseOff) {
      // only do this if turning a sub option on
      // remove the "_sub" and the number on the end (the last char)
      var mainOption = optionId.replace('_sub', '').slice(0, -1);

      checkbox = document.getElementById(mainOption);
      if (checkbox) checkbox.checked = true;
    }

    root.refresh_ABC();
  };

  // public function
  // function to create HTML for the music staff and notes.   We usually want more than one of these
  // baseIndex is the index for the css labels "staff-container1, staff-container2"
  // indexStartForNotes is the index for the note ids.
  root.HTMLforPermutationOptions = function () {
    return _view.buildPermutationOptionsHTML(class_permutation_type, usingTriplets());
  };
} // end of class

export { GrooveWriter };
