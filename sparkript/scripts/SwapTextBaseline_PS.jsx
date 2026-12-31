/*
  SwapTextBaseline.jsx for Adobe Photoshop
  Description: Swap the positions of two selected text layers.
               Vertical axis uses first-line baseline as anchor.
               Horizontal axis uses user-selected anchor (Left / Center / Right).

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

        // ---- Dialog ----
        var win = new Window('dialog', 'Swap Text Baseline  v1.0');
        win.alignChildren = ['fill', 'top'];
        win.margins = [20, 16, 20, 20];

        var anchorGrp = win.add('panel', undefined, 'Horizontal Anchor');
        anchorGrp.alignChildren = ['left', 'center'];
        anchorGrp.margins = [16, 14, 16, 10];
        var rbLeft = anchorGrp.add('radiobutton', undefined, 'Left');
        var rbCenter = anchorGrp.add('radiobutton', undefined, 'Center');
        var rbRight = anchorGrp.add('radiobutton', undefined, 'Right');
        rbLeft.value = true;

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
            swapByBaseline(tls[0], tls[1], hAnchor);
            restoreSelection(selectedIndices);
            win.close();
        };

        win.center();
        win.show();
    } finally {
        restoreRulerUnits(originalUnits);
    }
}

function swapByBaseline(layer1, layer2, hAnchor) {
    // Capture all measurements before any move
    var base1 = getBaselineY(layer1);
    var base2 = getBaselineY(layer2);
    var b1 = getBounds(layer1);
    var b2 = getBounds(layer2);

    var hVal1, hVal2;
    if (hAnchor === 'center') {
        hVal1 = (b1.left + b1.right) / 2;
        hVal2 = (b2.left + b2.right) / 2;
    } else if (hAnchor === 'right') {
        hVal1 = b1.right; hVal2 = b2.right;
    } else {
        hVal1 = b1.left; hVal2 = b2.left;
    }

    var dx = hVal2 - hVal1;
    var dy = base2 - base1;

    // Select layer1 by ID before moving (avoid moving all selected layers)
    selectLayerById(layer1.id, false);
    layer1.translate(new UnitValue(dx, 'px'), new UnitValue(dy, 'px'));

    // Select layer2 by ID before moving
    selectLayerById(layer2.id, false);
    layer2.translate(new UnitValue(-dx, 'px'), new UnitValue(-dy, 'px'));
}

function getBounds(layer) {
    var b = layer.bounds;
    return { left: b[0].as('px'), top: b[1].as('px'), right: b[2].as('px'), bottom: b[3].as('px') };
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
function selectLayerById(layerId, add) {
    var desc = new ActionDescriptor(); var ref = new ActionReference();
    ref.putIdentifier(charIDToTypeID('Lyr '), layerId);
    desc.putReference(charIDToTypeID('null'), ref);
    if (add) desc.putEnumerated(stringIDToTypeID('selectionModifier'), stringIDToTypeID('selectionModifierType'), stringIDToTypeID('addToSelection'));
    desc.putBoolean(charIDToTypeID('MkVs'), false);
    executeAction(charIDToTypeID('slct'), desc, DialogModes.NO);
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
