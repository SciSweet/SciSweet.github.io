/*
  CreateGuideAtBaseline.jsx for Adobe Illustrator
  Description: Create horizontal guides at the first-line baseline
               position of each selected text frame.
               Non-text items in the selection are ignored.

  Usage: Select 1+ text frames, then run the script.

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
        alert('Error: Please select at least 1 text frame.');
        return;
    }

    var tfs = collectTextFrames(sel);

    if (tfs.length < 1) {
        alert('Error: No text frames found in selection.\n(Non-text items are ignored.)');
        return;
    }

    // Collect baseline Y values, deduplicate close values
    var baselineYs = [];
    for (var i = 0; i < tfs.length; i++) {
        var y = getBaselineY(tfs[i]);
        if (!hasCloseValue(baselineYs, y, 0.01)) {
            baselineYs.push(y);
        }
    }

    // Get guide extent (how far the guide line stretches)
    var extent = getGuideExtent(doc);

    // Create a horizontal guide for each unique baseline
    for (var j = 0; j < baselineYs.length; j++) {
        var line = doc.pathItems.add();
        line.setEntirePath([[extent.minX, baselineYs[j]], [extent.maxX, baselineYs[j]]]);
        line.guides = true;
        line.stroked = false;
    }

    // Restore original selection
    doc.selection = sel;
}

/**
 * Check if array already contains a value within tolerance.
 * Avoids creating duplicate guides for texts sharing the same baseline.
 * @param {Array} arr - Array of numbers
 * @param {number} val - Value to check
 * @param {number} tol - Tolerance
 * @return {boolean}
 */
function hasCloseValue(arr, val, tol) {
    for (var i = 0; i < arr.length; i++) {
        if (Math.abs(arr[i] - val) < tol) return true;
    }
    return false;
}

/**
 * Get the extent across all artboards for guide line endpoints.
 * Matches the approach used in the SciPanel plugin.
 * @param {Document} doc - Active document
 * @return {Object} {minX, maxX}
 */
function getGuideExtent(doc) {
    var minX = Infinity, maxX = -Infinity;
    var minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < doc.artboards.length; i++) {
        var rect = doc.artboards[i].artboardRect;
        if (rect[0] < minX) minX = rect[0];
        if (rect[2] > maxX) maxX = rect[2];
        if (rect[3] < minY) minY = rect[3];
        if (rect[1] > maxY) maxY = rect[1];
    }
    var span = Math.max(maxX - minX, maxY - minY, doc.width, doc.height);
    return { minX: minX - span, maxX: maxX + span };
}

// ---- Text frame collection ----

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

// ---- Baseline measurement ----

function getBaselineY(tf) {
    if (tf.kind === TextType.POINTTEXT) {
        return tf.anchor[1];
    }
    return getAreaTextBaselineY(tf);
}

function getAreaTextBaselineY(tf) {
    var doc = app.activeDocument;
    var tempTf = null;

    try {
        var firstLineAttr = tf.lines[0].characterAttributes;
        var fontSize = firstLineAttr.size;
        var textFontObj = null;
        try { textFontObj = firstLineAttr.textFont; } catch (e) {}

        tempTf = doc.textFrames.pointText([0, 0]);
        tempTf.contents = 'Hg';
        tempTf.textRange.characterAttributes.size = fontSize;
        if (textFontObj) {
            try { tempTf.textRange.characterAttributes.textFont = textFontObj; } catch (e) {}
        }

        var ascent = tempTf.top - tempTf.anchor[1];
        tempTf.remove();
        tempTf = null;

        return tf.top - ascent;
    } catch (e) {
        if (tempTf) { try { tempTf.remove(); } catch (e2) {} }
        try {
            return tf.top - tf.lines[0].characterAttributes.size;
        } catch (e3) {
            return tf.top - 12;
        }
    }
}

try {
    main();
} catch (e) {
    alert('Error: ' + e.message);
}
