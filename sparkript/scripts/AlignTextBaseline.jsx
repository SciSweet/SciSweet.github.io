/*
  AlignTextBaseline.jsx for Adobe Illustrator
  Description: Align selected text frames vertically by their first-line baseline.
               Non-text items in the selection are ignored.
               The anchor is the first text frame after positional sort.
               Point Text uses anchor[1]; Area Text uses a temporary
               Point Text duplicate to obtain the accurate baseline Y.

  Usage: Select 2+ text frames, then run the script.

  @version 1.0.0
  @author Anonymous User
*/

//@target illustrator
app.preferences.setBooleanPreference('ShowExternalJSXWarning', false);

function main() {
    if (!app.documents.length) {
        alert('Error: Please open a document first.');
        return;
    }

    var doc = app.activeDocument;
    var sel = doc.selection;
    if (!sel || sel.length === 0) {
        alert('Error: Please select at least 2 text frames.');
        return;
    }

    // Collect text frames from selection (recursive into groups)
    var tfs = collectTextFrames(sel);

    if (tfs.length < 2) {
        alert('Error: Please select at least 2 text frames.\n(Non-text items are ignored.)');
        return;
    }

    // Sort by position: determine dominant axis, then sort
    sortByPosition(tfs);

    // Get baseline Y for the anchor (first after sort)
    var anchorBaseline = getBaselineY(tfs[0]);

    // Align all other text frames to the anchor baseline
    for (var i = 1; i < tfs.length; i++) {
        var curBaseline = getBaselineY(tfs[i]);
        var deltaY = anchorBaseline - curBaseline; // AI Y-up: positive = move up
        if (deltaY !== 0) {
            tfs[i].translate(0, deltaY);
        }
    }
}

/**
 * Recursively collect TextFrame items from a selection array.
 * Descends into GroupItems.
 * @param {Array} items - Array-like collection of PageItems
 * @return {Array} Array of TextFrame items
 */
function collectTextFrames(items) {
    var result = [];
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.typename === 'TextFrame') {
            result.push(item);
        } else if (item.typename === 'GroupItem') {
            var nested = collectTextFrames(item.pageItems);
            for (var j = 0; j < nested.length; j++) {
                result.push(nested[j]);
            }
        }
    }
    return result;
}

/**
 * Get the first-line baseline Y coordinate of a text frame.
 * - Point Text: uses anchor[1] directly (anchor IS the baseline).
 * - Area Text: creates a temporary Point Text with matching font/size
 *   to measure the font ascent, then calculates baseline as
 *   frameTop - ascent.
 * @param {TextFrame} tf - A TextFrame item
 * @return {number} Baseline Y in AI coordinates (Y-up)
 */
function getBaselineY(tf) {
    // Point Text: anchor[1] is the baseline Y
    if (tf.kind === TextType.POINTTEXT) {
        return tf.anchor[1];
    }

    // Area Text: measure ascent via temporary Point Text
    return getAreaTextBaselineY(tf);
}

/**
 * Get baseline Y for an Area Text frame.
 * Strategy: create a temporary Point Text with the same font and size
 * as the first line. For point text, anchor = baseline, so
 * ascent = tempTf.top - tempTf.anchor[1].
 * Area text first baseline (default "Ascent" mode) = frameTop - ascent.
 * @param {TextFrame} tf - An Area Text frame
 * @return {number} Baseline Y in AI coordinates
 */
function getAreaTextBaselineY(tf) {
    var doc = app.activeDocument;
    var tempTf = null;

    try {
        var firstLineAttr = tf.lines[0].characterAttributes;
        var fontSize = firstLineAttr.size;
        var textFontObj = null;
        try { textFontObj = firstLineAttr.textFont; } catch (e) {}

        // Create a temp point text at an arbitrary position
        tempTf = doc.textFrames.pointText([0, 0]);
        tempTf.contents = 'Hg'; // characters with both ascenders and descenders
        tempTf.textRange.characterAttributes.size = fontSize;
        if (textFontObj) {
            try {
                tempTf.textRange.characterAttributes.textFont = textFontObj;
            } catch (e) {}
        }

        // For point text: anchor[1] is baseline, top is highest extent
        // ascent = top - baseline
        var ascent = tempTf.top - tempTf.anchor[1];
        tempTf.remove();
        tempTf = null;

        // Area text first baseline = frame top - ascent
        return tf.top - ascent;
    } catch (e) {
        if (tempTf) { try { tempTf.remove(); } catch (e2) {} }
        // Fallback: approximate with fontSize
        try {
            return tf.top - tf.lines[0].characterAttributes.size;
        } catch (e3) {
            return tf.top - 12;
        }
    }
}

/**
 * Sort text frames by position: determine dominant spread axis,
 * then sort accordingly.
 * Based on Hiroyuki Sato / Sergey Osokin's approach.
 * @param {Array} coll - Array of TextFrame items (sorted in place)
 */
function sortByPosition(coll) {
    var hs = [];
    var vs = [];
    for (var i = 0; i < coll.length; i++) {
        hs.push(coll[i].left);
        vs.push(coll[i].top);
    }
    var hSpread = arrMax(hs) - arrMin(hs);
    var vSpread = arrMax(vs) - arrMin(vs);

    if (hSpread > vSpread) {
        // Dominant axis is horizontal: sort left-to-right
        coll.sort(function (a, b) {
            return a.left === b.left ? b.top - a.top : a.left - b.left;
        });
    } else {
        // Dominant axis is vertical: sort top-to-bottom (AI Y-up: larger top = higher)
        coll.sort(function (a, b) {
            return a.top === b.top ? a.left - b.left : b.top - a.top;
        });
    }
}

function arrMax(arr) {
    var m = arr[0];
    for (var i = 1; i < arr.length; i++) { if (arr[i] > m) m = arr[i]; }
    return m;
}

function arrMin(arr) {
    var m = arr[0];
    for (var i = 1; i < arr.length; i++) { if (arr[i] < m) m = arr[i]; }
    return m;
}

try {
    main();
} catch (e) {
    alert('Error: ' + e.message);
}
