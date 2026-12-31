/*
  DistributeTextBaseline.jsx for Adobe Illustrator
  Description: Distribute selected text frames vertically by their
               first-line baseline with fixed spacing or even distribution.
               Non-text items in the selection are ignored.
               Point Text uses anchor[1]; Area Text uses a temporary
               Point Text to measure the font ascent for baseline calculation.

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

    var tfs = collectTextFrames(sel);

    if (tfs.length < 2) {
        alert('Error: Please select at least 2 text frames.\n(Non-text items are ignored.)');
        return;
    }

    // Sort by vertical position: top-to-bottom (AI Y-up: larger top = higher)
    tfs.sort(function (a, b) {
        var ay = getBaselineY(a);
        var by = getBaselineY(b);
        return by - ay; // descending Y = top first
    });

    // Cache baseline values for all text frames
    var baselines = [];
    for (var i = 0; i < tfs.length; i++) {
        baselines.push(getBaselineY(tfs[i]));
    }

    // Measure current spacing between first two baselines as default
    var currentSpacing = 0;
    if (tfs.length >= 2) {
        currentSpacing = Math.round(Math.abs(baselines[0] - baselines[1]) * 100) / 100;
    }

    // Scale factor for Large Canvas mode
    var sf = doc.scaleFactor ? doc.scaleFactor : 1;
    var isUndo = false;

    // ---- Dialog ----
    var win = new Window('dialog', 'Distribute Text Baseline  v1.0');
    win.alignChildren = ['fill', 'top'];
    win.margins = [20, 16, 20, 20];

    // Info text
    var infoTxt = win.add('statictext', undefined, tfs.length + ' text frames selected');
    infoTxt.graphics.foregroundColor = infoTxt.graphics.newPen(
        infoTxt.graphics.PenType.SOLID_COLOR, [0.55, 0.55, 0.55], 1
    );

    // Layout: 3 rows, each with [col1 = label/radio, col2 = input/button]
    // col1 width fixed so col2 items align vertically
    var COL1 = 110;
    var COL2 = 100;

    // Row 1: Fixed Spacing radio + Spacing input
    var row1 = win.add('group');
    row1.alignChildren = ['left', 'center'];
    var rbFixed = row1.add('radiobutton', undefined, 'Fixed Spacing');
    rbFixed.preferredSize = [COL1, -1];
    rbFixed.value = true;
    var spacingInp = row1.add('edittext', undefined, currentSpacing);
    spacingInp.preferredSize = [COL2, 26];
    spacingInp.active = true;

    // Row 2: Even radio + Cancel button
    var row2 = win.add('group');
    row2.alignChildren = ['left', 'center'];
    var rbEven = row2.add('radiobutton', undefined, 'Even');
    rbEven.preferredSize = [COL1, -1];
    var cancelBtn = row2.add('button', undefined, 'Cancel', { name: 'cancel' });
    cancelBtn.preferredSize = [COL2, -1];

    // Row 3: Preview checkbox + OK button
    var row3 = win.add('group');
    row3.alignChildren = ['left', 'center'];
    var isPreview = row3.add('checkbox', undefined, 'Preview');
    isPreview.preferredSize = [COL1, -1];
    isPreview.value = false;
    var okBtn = row3.add('button', undefined, 'OK', { name: 'ok' });
    okBtn.preferredSize = [COL2, -1];

    // ---- Mode switching ----
    rbFixed.onClick = function () {
        spacingInp.enabled = true;
        doPreview();
    };

    rbEven.onClick = function () {
        spacingInp.enabled = false;
        doPreview();
    };

    // ---- Key handler for spacing input ----
    spacingInp.addEventListener('keydown', function (kd) {
        var step = ScriptUI.environment.keyboardState['shiftKey'] ? 10 : 1;
        if (kd.keyName === 'Down') {
            spacingInp.text = parseNum(spacingInp.text) - step;
            kd.preventDefault();
            doPreview();
        }
        if (kd.keyName === 'Up') {
            spacingInp.text = parseNum(spacingInp.text) + step;
            kd.preventDefault();
            doPreview();
        }
    });

    // ---- Preview ----
    spacingInp.onChanging = doPreview;
    isPreview.onClick = doPreview;

    function doPreview() {
        try {
            if (isPreview.value) {
                if (isUndo) app.undo();
                else isUndo = true;
                distribute();
                app.redraw();
            } else if (isUndo) {
                app.undo();
                app.redraw();
                isUndo = false;
            }
        } catch (e) {}
    }

    function distribute() {
        if (rbEven.value) {
            distributeEven(tfs, baselines);
        } else {
            var spacing = parseNum(spacingInp.text, currentSpacing) / sf;
            distributeFixed(tfs, baselines, spacing);
        }
    }

    // ---- Buttons ----
    cancelBtn.onClick = win.close;

    okBtn.onClick = function () {
        if (isPreview.value && isUndo) app.undo();
        distribute();
        isUndo = false;
        win.close();
    };

    win.onClose = function () {
        try {
            if (isUndo) app.undo();
        } catch (e) {}
    };

    win.center();
    win.show();
}

// ---- Distribution functions ----

/**
 * Distribute text frames with fixed baseline-to-baseline spacing.
 * First text frame stays put; each subsequent frame is placed
 * so its baseline is [spacing] points below the previous one.
 * @param {Array} tfs - Sorted TextFrame array (top-to-bottom)
 * @param {Array} baselines - Cached original baseline Y values
 * @param {number} spacing - Baseline-to-baseline distance in points
 */
function distributeFixed(tfs, baselines, spacing) {
    var anchorY = baselines[0];
    for (var i = 1; i < tfs.length; i++) {
        var targetY = anchorY - spacing * i; // move down = decrease Y
        var curY = getBaselineY(tfs[i]);
        var deltaY = targetY - curY;
        if (deltaY !== 0) {
            tfs[i].translate(0, deltaY);
        }
    }
}

/**
 * Distribute text frames with even spacing between baselines.
 * First and last text frames stay put; intermediate frames
 * are repositioned so baselines are equally spaced.
 * @param {Array} tfs - Sorted TextFrame array (top-to-bottom)
 * @param {Array} baselines - Cached original baseline Y values
 */
function distributeEven(tfs, baselines) {
    if (tfs.length < 3) {
        // With only 2 items, nothing to redistribute
        return;
    }

    var firstY = baselines[0];
    var lastY = baselines[tfs.length - 1];
    var totalSpan = firstY - lastY; // positive because firstY > lastY (Y-up)
    var step = totalSpan / (tfs.length - 1);

    for (var i = 1; i < tfs.length - 1; i++) {
        var targetY = firstY - step * i;
        var curY = getBaselineY(tfs[i]);
        var deltaY = targetY - curY;
        if (deltaY !== 0) {
            tfs[i].translate(0, deltaY);
        }
    }
}

// ---- Text frame collection ----

/**
 * Recursively collect TextFrame items from a selection array.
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

// ---- Baseline measurement ----

/**
 * Get the first-line baseline Y of a text frame.
 * Point Text: anchor[1]. Area Text: frame top minus font ascent.
 * @param {TextFrame} tf - A TextFrame item
 * @return {number} Baseline Y in AI coordinates (Y-up)
 */
function getBaselineY(tf) {
    if (tf.kind === TextType.POINTTEXT) {
        return tf.anchor[1];
    }
    return getAreaTextBaselineY(tf);
}

/**
 * Get baseline Y for Area Text by measuring font ascent
 * via a temporary Point Text with matching attributes.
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

// ---- Utility ----

/**
 * Parse a string to a number, with fallback default.
 * @param {string} str - Input string
 * @param {number} [def=0] - Default if parsing fails
 * @return {number}
 */
function parseNum(str, def) {
    if (def === undefined) def = 0;
    str = String(str).replace(/,/g, '.').replace(/[^\d.\-]/g, '');
    var parts = str.split('.');
    str = parts[0] ? parts[0] + '.' + parts.slice(1).join('') : '';
    str = str.substr(0, 1) + str.substr(1).replace(/-/g, '');
    var n = parseFloat(str);
    return isNaN(n) ? def : n;
}

try {
    main();
} catch (e) {
    alert('Error: ' + e.message);
}
