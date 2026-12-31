/*
  SwapTextBaseline.jsx for Adobe Illustrator
  Description: Swap the positions of two selected text frames.
               Vertical axis uses first-line baseline as anchor.
               Horizontal axis uses user-selected anchor (Left / Center / Right).
               Non-text items are ignored; exactly 2 text frames required.

  Usage: Select exactly 2 text frames, then run the script.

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
        alert('Error: Please select exactly 2 text frames.');
        return;
    }

    var tfs = collectTextFrames(sel);

    if (tfs.length !== 2) {
        alert('Error: Please select exactly 2 text frames.\n(Non-text items are ignored. Found ' + tfs.length + ' text frame(s).)');
        return;
    }

    // ---- Dialog ----
    var win = new Window('dialog', 'Swap Text Baseline  v1.0');
    win.alignChildren = ['fill', 'top'];
    win.margins = [20, 16, 20, 20];

    // Horizontal anchor selection
    var anchorGrp = win.add('panel', undefined, 'Horizontal Anchor');
    anchorGrp.alignChildren = ['left', 'center'];
    anchorGrp.margins = [16, 14, 16, 10];

    var rbLeft = anchorGrp.add('radiobutton', undefined, 'Left');
    var rbCenter = anchorGrp.add('radiobutton', undefined, 'Center');
    var rbRight = anchorGrp.add('radiobutton', undefined, 'Right');
    rbLeft.value = true;

    // Buttons — align with panel content
    var btnGrp = win.add('group');
    btnGrp.alignment = ['fill', 'center'];
    btnGrp.spacing = 8;
    var cancelBtn = btnGrp.add('button', undefined, 'Cancel', { name: 'cancel' });
    var okBtn = btnGrp.add('button', undefined, 'OK', { name: 'ok' });

    cancelBtn.onClick = win.close;

    okBtn.onClick = function () {
        var hAnchor = 'left';
        if (rbCenter.value) hAnchor = 'center';
        else if (rbRight.value) hAnchor = 'right';

        swapByBaseline(tfs[0], tfs[1], hAnchor);
        win.close();
    };

    win.center();
    win.show();
}

/**
 * Swap two text frames: vertical by baseline, horizontal by chosen anchor.
 * @param {TextFrame} tf1 - First text frame
 * @param {TextFrame} tf2 - Second text frame
 * @param {string} hAnchor - 'left', 'center', or 'right'
 */
function swapByBaseline(tf1, tf2, hAnchor) {
    // Vertical: baseline Y
    var base1 = getBaselineY(tf1);
    var base2 = getBaselineY(tf2);

    // Horizontal: bounds-based
    var b1 = getBounds(tf1);
    var b2 = getBounds(tf2);

    var hVal1, hVal2;
    if (hAnchor === 'center') {
        hVal1 = b1.centerX;
        hVal2 = b2.centerX;
    } else if (hAnchor === 'right') {
        hVal1 = b1.right;
        hVal2 = b2.right;
    } else {
        hVal1 = b1.left;
        hVal2 = b2.left;
    }

    // tf1 moves to tf2's anchor position, tf2 moves to tf1's
    var dx1 = hVal2 - hVal1;
    var dy1 = base2 - base1;
    var dx2 = hVal1 - hVal2;
    var dy2 = base1 - base2;

    tf1.translate(dx1, dy1);
    tf2.translate(dx2, dy2);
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

// ---- Bounds helper ----

/**
 * Get bounds of an item.
 * @param {PageItem} item - Any PageItem
 * @return {Object} {left, top, right, bottom, centerX, centerY}
 */
function getBounds(item) {
    var b = item.visibleBounds; // [left, top, right, bottom]
    return {
        left: b[0],
        top: b[1],
        right: b[2],
        bottom: b[3],
        centerX: (b[0] + b[2]) / 2,
        centerY: (b[1] + b[3]) / 2
    };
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

try {
    main();
} catch (e) {
    alert('Error: ' + e.message);
}
