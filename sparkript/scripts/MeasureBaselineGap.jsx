/*
  MeasureBaselineGap.jsx for Adobe Illustrator
  Description: Measure the vertical distance between the first-line
               baselines of exactly 2 selected text frames.
               Non-text items in the selection are ignored.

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

    var base1 = getBaselineY(tfs[0]);
    var base2 = getBaselineY(tfs[1]);
    var gap = Math.round(Math.abs(base1 - base2) * 100) / 100;

    alert('Baseline Gap:  ' + gap + ' pt');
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
