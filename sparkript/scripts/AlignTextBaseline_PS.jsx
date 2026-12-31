/*
  AlignTextBaseline.jsx for Adobe Photoshop
  Description: Align selected text layers vertically by their first-line baseline.
               Non-text layers in the selection are ignored.
               The anchor is the first text layer after positional sort.

  Usage: Select 2+ text layers, then run the script.

  @version 1.0.0
  @author Anonymous User
*/

#target photoshop
app.bringToFront();

function main() {
    if (!app.documents.length) {
        alert('Error: Please open a document first.');
        return;
    }

    var doc = app.activeDocument;
    var originalUnits = ensurePixelUnits();

    try {
        var selectedIndices = getSelectedLayersIndex(doc);
        var tls = collectTextLayersFromIndices(doc, selectedIndices);

        if (tls.length < 2) {
            alert('Error: Please select at least 2 text layers.\n(Non-text layers are ignored.)');
            return;
        }

        sortByPosition(tls);

        var anchorBaseline = getBaselineY(tls[0]);

        for (var i = 1; i < tls.length; i++) {
            var curBaseline = getBaselineY(tls[i]);
            var deltaY = anchorBaseline - curBaseline;
            if (deltaY !== 0) {
                selectLayerById(tls[i].id, false);
                tls[i].translate(new UnitValue(0, 'px'), new UnitValue(deltaY, 'px'));
            }
        }

        // Restore original selection
        restoreSelection(selectedIndices);
    } finally {
        restoreRulerUnits(originalUnits);
    }
}

// ---- Layer selection (matching plugin pattern) ----

function getSelectedLayersIndex(doc) {
    var selectedLayers = [];
    var ref = new ActionReference();
    ref.putEnumerated(charIDToTypeID('Dcmn'), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
    var desc = executeActionGet(ref);
    var targetKey = stringIDToTypeID('targetLayers');

    if (desc.hasKey(targetKey)) {
        var list = desc.getList(targetKey);
        for (var i = 0; i < list.count; i++) {
            try {
                doc.backgroundLayer;
                selectedLayers.push(list.getReference(i).getIndex());
            } catch (e) {
                selectedLayers.push(list.getReference(i).getIndex() + 1);
            }
        }
    } else {
        var ref2 = new ActionReference();
        ref2.putProperty(charIDToTypeID('Prpr'), charIDToTypeID('ItmI'));
        ref2.putEnumerated(charIDToTypeID('Lyr '), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
        try {
            doc.backgroundLayer;
            selectedLayers.push(executeActionGet(ref2).getInteger(charIDToTypeID('ItmI')) - 1);
        } catch (e) {
            selectedLayers.push(executeActionGet(ref2).getInteger(charIDToTypeID('ItmI')));
        }
    }
    return selectedLayers;
}

function selectLayerByIndex(index, add) {
    var ref = new ActionReference();
    ref.putIndex(charIDToTypeID('Lyr '), index);
    var desc = new ActionDescriptor();
    desc.putReference(charIDToTypeID('null'), ref);
    if (add) desc.putEnumerated(stringIDToTypeID('selectionModifier'), stringIDToTypeID('selectionModifierType'), stringIDToTypeID('addToSelection'));
    desc.putBoolean(charIDToTypeID('MkVs'), false);
    try { executeAction(charIDToTypeID('slct'), desc, DialogModes.NO); } catch (e) {}
}

function selectLayerById(layerId, add) {
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putIdentifier(charIDToTypeID('Lyr '), layerId);
    desc.putReference(charIDToTypeID('null'), ref);
    if (add) desc.putEnumerated(stringIDToTypeID('selectionModifier'), stringIDToTypeID('selectionModifierType'), stringIDToTypeID('addToSelection'));
    desc.putBoolean(charIDToTypeID('MkVs'), false);
    executeAction(charIDToTypeID('slct'), desc, DialogModes.NO);
}

function restoreSelection(indices) {
    for (var i = 0; i < indices.length; i++) {
        selectLayerByIndex(indices[i], i > 0);
    }
}

/**
 * Collect text layers from selected indices.
 * Selects each by index, checks if it's a text layer, collects it.
 */
function collectTextLayersFromIndices(doc, indices) {
    var result = [];
    for (var i = 0; i < indices.length; i++) {
        selectLayerByIndex(indices[i], false);
        var layer = doc.activeLayer;
        if (layer.kind === LayerKind.TEXT) {
            result.push(layer);
        }
    }
    return result;
}

// ---- Unit helpers ----

function ensurePixelUnits() {
    var orig = app.preferences.rulerUnits;
    if (orig !== Units.PIXELS) app.preferences.rulerUnits = Units.PIXELS;
    return orig;
}

function restoreRulerUnits(orig) {
    if (app.preferences.rulerUnits !== orig) app.preferences.rulerUnits = orig;
}

// ---- Baseline measurement ----

function getBaselineY(layer) {
    var ti = layer.textItem;
    var posY = ti.position[1].as('px');
    if (ti.kind === TextType.POINTTEXT) return posY;
    return getParagraphTextBaselineY(layer);
}

function getParagraphTextBaselineY(layer) {
    var doc = app.activeDocument;
    var ti = layer.textItem;
    var topY = ti.position[1].as('px');
    var fontSize = ti.size.as('px');
    var fontName = '';
    try { fontName = ti.font; } catch (e) {}

    var tempLayer = doc.artLayers.add();
    tempLayer.kind = LayerKind.TEXT;
    var tempTi = tempLayer.textItem;
    tempTi.kind = TextType.POINTTEXT;
    tempTi.contents = 'Hg';
    tempTi.size = new UnitValue(fontSize, 'px');
    if (fontName) { try { tempTi.font = fontName; } catch (e) {} }
    tempTi.position = [new UnitValue(0, 'px'), new UnitValue(100, 'px')];

    var ascent = tempTi.position[1].as('px') - tempLayer.bounds[1].as('px');
    tempLayer.remove();

    return topY + ascent;
}

// ---- Sort ----

function sortByPosition(coll) {
    var hs = [], vs = [];
    for (var i = 0; i < coll.length; i++) {
        hs.push(coll[i].textItem.position[0].as('px'));
        vs.push(coll[i].textItem.position[1].as('px'));
    }
    var hSpread = arrMax(hs) - arrMin(hs);
    var vSpread = arrMax(vs) - arrMin(vs);

    if (hSpread > vSpread) {
        coll.sort(function (a, b) { return a.textItem.position[0].as('px') - b.textItem.position[0].as('px'); });
    } else {
        coll.sort(function (a, b) { return a.textItem.position[1].as('px') - b.textItem.position[1].as('px'); });
    }
}

function arrMax(arr) { var m = arr[0]; for (var i = 1; i < arr.length; i++) if (arr[i] > m) m = arr[i]; return m; }
function arrMin(arr) { var m = arr[0]; for (var i = 1; i < arr.length; i++) if (arr[i] < m) m = arr[i]; return m; }

try { main(); } catch (e) { alert('Error: ' + e.message); }
