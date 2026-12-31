/*
  SnapBaselineToGuide.jsx for Adobe Illustrator
  Description: Snap selected text frames to the nearest horizontal guide
               by their first-line baseline. Each text frame independently
               finds its closest horizontal guide.
               Non-text items in the selection are ignored.
               Rotated text uses anchor[1] as the baseline reference point.

  Usage: Select 1+ text frames with horizontal guides present, then run.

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

    // Collect horizontal guide Y positions
    var hGuides = collectHorizontalGuides(doc);

    if (hGuides.length === 0) {
        alert('Error: No horizontal guides found in the document.');
        return;
    }

    // Snap each text frame to its nearest horizontal guide
    for (var i = 0; i < tfs.length; i++) {
        var baseY = getBaselineY(tfs[i]);
        var nearestY = findNearestGuide(baseY, hGuides);
        var deltaY = nearestY - baseY;
        if (deltaY !== 0) {
            tfs[i].translate(0, deltaY);
        }
    }
}

/**
 * Find the nearest guide Y to a given baseline Y.
 * @param {number} baseY - Baseline Y coordinate
 * @param {Array} guides - Array of horizontal guide Y values
 * @return {number} Y value of the nearest guide
 */
function findNearestGuide(baseY, guides) {
    var bestY = guides[0];
    var bestDist = Math.abs(baseY - guides[0]);

    for (var i = 1; i < guides.length; i++) {
        var dist = Math.abs(baseY - guides[i]);
        if (dist < bestDist) {
            bestDist = dist;
            bestY = guides[i];
        }
    }
    return bestY;
}

/**
 * Collect Y positions of all horizontal guides in the document.
 * Guides in AI are PathItem objects with .guides === true.
 * A horizontal guide has two anchor points with the same Y.
 * @param {Document} doc - Active document
 * @return {Array} Array of Y values (numbers)
 */
function collectHorizontalGuides(doc) {
    var result = [];

    function processLayer(layer) {
        for (var i = 0; i < layer.pathItems.length; i++) {
            var pi = layer.pathItems[i];
            if (!pi.guides || pi.pathPoints.length < 2) continue;

            var p1 = pi.pathPoints[0].anchor;
            var p2 = pi.pathPoints[1].anchor;
            // Horizontal: same Y (within tolerance)
            if (Math.abs(p1[1] - p2[1]) < 0.001) {
                result.push(p1[1]);
            }
        }
        for (var j = 0; j < layer.layers.length; j++) {
            processLayer(layer.layers[j]);
        }
    }

    for (var i = 0; i < doc.layers.length; i++) {
        processLayer(doc.layers[i]);
    }
    return result;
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
