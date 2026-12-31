/*
  MeasureBaselineGap.jsx for Adobe Photoshop
  Description: Measure the vertical distance between the first-line
               baselines of exactly 2 selected text layers.

  Usage: Select exactly 2 text layers, then run the script.

  @version 1.0.0
  @author Anonymous User
*/

#target photoshop
app.bringToFront();

function main() {
    if (!app.documents.length) { alert('Error: Please open a document first.'); return; }

    var doc = app.activeDocument;
    var originalUnits = ensurePixelUnits();

    try {
        var selectedIndices = getSelectedLayersIndex(doc);
        var tls = collectTextLayersFromIndices(doc, selectedIndices);

        if (tls.length !== 2) {
            alert('Error: Please select exactly 2 text layers.\n(Non-text layers are ignored. Found ' + tls.length + ' text layer(s).)');
            restoreSelection(selectedIndices);
            return;
        }

        var base1 = getBaselineY(tls[0]);
        var base2 = getBaselineY(tls[1]);
        var gap = Math.round(Math.abs(base1 - base2) * 100) / 100;

        restoreSelection(selectedIndices);
        alert('Baseline Gap:  ' + gap + ' px');
    } finally {
        restoreRulerUnits(originalUnits);
    }
}

// ---- Shared functions ----

function getSelectedLayersIndex(doc) {
    var selectedLayers = [];
    var ref = new ActionReference();
    ref.putEnumerated(charIDToTypeID('Dcmn'), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
    var desc = executeActionGet(ref);
    var targetKey = stringIDToTypeID('targetLayers');
    if (desc.hasKey(targetKey)) {
        var list = desc.getList(targetKey);
        for (var i = 0; i < list.count; i++) {
            try { doc.backgroundLayer; selectedLayers.push(list.getReference(i).getIndex()); }
            catch (e) { selectedLayers.push(list.getReference(i).getIndex() + 1); }
        }
    } else {
        var ref2 = new ActionReference();
        ref2.putProperty(charIDToTypeID('Prpr'), charIDToTypeID('ItmI'));
        ref2.putEnumerated(charIDToTypeID('Lyr '), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
        try { doc.backgroundLayer; selectedLayers.push(executeActionGet(ref2).getInteger(charIDToTypeID('ItmI')) - 1); }
        catch (e) { selectedLayers.push(executeActionGet(ref2).getInteger(charIDToTypeID('ItmI'))); }
    }
    return selectedLayers;
}
function selectLayerByIndex(index, add) {
    var ref = new ActionReference(); ref.putIndex(charIDToTypeID('Lyr '), index);
    var desc = new ActionDescriptor(); desc.putReference(charIDToTypeID('null'), ref);
    if (add) desc.putEnumerated(stringIDToTypeID('selectionModifier'), stringIDToTypeID('selectionModifierType'), stringIDToTypeID('addToSelection'));
    desc.putBoolean(charIDToTypeID('MkVs'), false);
    try { executeAction(charIDToTypeID('slct'), desc, DialogModes.NO); } catch (e) {}
}
function restoreSelection(indices) { for (var i = 0; i < indices.length; i++) selectLayerByIndex(indices[i], i > 0); }
function collectTextLayersFromIndices(doc, indices) {
    var result = [];
    for (var i = 0; i < indices.length; i++) { selectLayerByIndex(indices[i], false); var layer = doc.activeLayer; if (layer.kind === LayerKind.TEXT) result.push(layer); }
    return result;
}
function ensurePixelUnits() { var o = app.preferences.rulerUnits; if (o !== Units.PIXELS) app.preferences.rulerUnits = Units.PIXELS; return o; }
function restoreRulerUnits(o) { if (app.preferences.rulerUnits !== o) app.preferences.rulerUnits = o; }

function getBaselineY(layer) {
    var ti = layer.textItem; var posY = ti.position[1].as('px');
    if (ti.kind === TextType.POINTTEXT) return posY;
    return getParagraphTextBaselineY(layer);
}
function getParagraphTextBaselineY(layer) {
    var doc = app.activeDocument; var ti = layer.textItem;
    var topY = ti.position[1].as('px'); var fontSize = ti.size.as('px');
    var fontName = ''; try { fontName = ti.font; } catch (e) {}
    var tempLayer = doc.artLayers.add(); tempLayer.kind = LayerKind.TEXT;
    var tempTi = tempLayer.textItem; tempTi.kind = TextType.POINTTEXT; tempTi.contents = 'Hg';
    tempTi.size = new UnitValue(fontSize, 'px');
    if (fontName) { try { tempTi.font = fontName; } catch (e) {} }
    tempTi.position = [new UnitValue(0, 'px'), new UnitValue(100, 'px')];
    var ascent = tempTi.position[1].as('px') - tempLayer.bounds[1].as('px');
    tempLayer.remove(); return topY + ascent;
}

try { main(); } catch (e) { alert('Error: ' + e.message); }
