/*
  DistributeTextBaseline.jsx for Adobe Photoshop
  Description: Distribute selected text layers vertically by their
               first-line baseline with fixed spacing or even distribution.

  Usage: Select 2+ text layers, then run the script.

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

        if (tls.length < 2) {
            alert('Error: Please select at least 2 text layers.\n(Non-text layers are ignored.)');
            restoreSelection(selectedIndices);
            return;
        }

        // Sort by baseline Y (top to bottom)
        var baselines = [];
        for (var i = 0; i < tls.length; i++) {
            baselines.push({ layer: tls[i], baseY: getBaselineY(tls[i]) });
        }
        baselines.sort(function (a, b) { return a.baseY - b.baseY; });

        var sortedLayers = [];
        var sortedBaseY = [];
        for (var j = 0; j < baselines.length; j++) {
            sortedLayers.push(baselines[j].layer);
            sortedBaseY.push(baselines[j].baseY);
        }

        var currentSpacing = 0;
        if (sortedLayers.length >= 2) {
            currentSpacing = Math.round(Math.abs(sortedBaseY[1] - sortedBaseY[0]) * 100) / 100;
        }

        var savedState = doc.activeHistoryState;
        var isUndo = false;

        // ---- Dialog ----
        var win = new Window('dialog', 'Distribute Text Baseline  v1.0');
        win.alignChildren = ['fill', 'top'];
        win.margins = [20, 16, 20, 20];

        var infoTxt = win.add('statictext', undefined, tls.length + ' text layers selected');
        infoTxt.graphics.foregroundColor = infoTxt.graphics.newPen(
            infoTxt.graphics.PenType.SOLID_COLOR, [0.55, 0.55, 0.55], 1);

        var COL1 = 110, COL2 = 100;

        var row1 = win.add('group'); row1.alignChildren = ['left', 'center'];
        var rbFixed = row1.add('radiobutton', undefined, 'Fixed Spacing');
        rbFixed.preferredSize = [COL1, -1]; rbFixed.value = true;
        var spacingInp = row1.add('edittext', undefined, currentSpacing);
        spacingInp.preferredSize = [COL2, 26]; spacingInp.active = true;

        var row2 = win.add('group'); row2.alignChildren = ['left', 'center'];
        var rbEven = row2.add('radiobutton', undefined, 'Even');
        rbEven.preferredSize = [COL1, -1];
        var cancelBtn = row2.add('button', undefined, 'Cancel', { name: 'cancel' });
        cancelBtn.preferredSize = [COL2, -1];

        var row3 = win.add('group'); row3.alignChildren = ['left', 'center'];
        var isPreview = row3.add('checkbox', undefined, 'Preview');
        isPreview.preferredSize = [COL1, -1]; isPreview.value = false;
        var okBtn = row3.add('button', undefined, 'OK', { name: 'ok' });
        okBtn.preferredSize = [COL2, -1];

        rbFixed.onClick = function () { spacingInp.enabled = true; doPreview(); };
        rbEven.onClick = function () { spacingInp.enabled = false; doPreview(); };

        spacingInp.addEventListener('keydown', function (kd) {
            var step = ScriptUI.environment.keyboardState['shiftKey'] ? 10 : 1;
            if (kd.keyName === 'Down') { spacingInp.text = parseNum(spacingInp.text) - step; kd.preventDefault(); doPreview(); }
            if (kd.keyName === 'Up') { spacingInp.text = parseNum(spacingInp.text) + step; kd.preventDefault(); doPreview(); }
        });

        spacingInp.onChanging = doPreview;
        isPreview.onClick = doPreview;

        function doPreview() {
            try {
                if (isPreview.value) {
                    if (isUndo) doc.activeHistoryState = savedState;
                    else isUndo = true;
                    distribute();
                } else if (isUndo) {
                    doc.activeHistoryState = savedState;
                    isUndo = false;
                }
            } catch (e) {}
        }

        function distribute() {
            if (rbEven.value) {
                distributeEven(sortedLayers, sortedBaseY);
            } else {
                distributeFixed(sortedLayers, sortedBaseY, parseNum(spacingInp.text, currentSpacing));
            }
        }

        cancelBtn.onClick = win.close;
        okBtn.onClick = function () {
            if (isPreview.value && isUndo) doc.activeHistoryState = savedState;
            distribute();
            isUndo = false;
            restoreSelection(selectedIndices);
            win.close();
        };
        win.onClose = function () {
            try { if (isUndo) doc.activeHistoryState = savedState; } catch (e) {}
        };

        win.center();
        win.show();
    } finally {
        restoreRulerUnits(originalUnits);
    }
}

function distributeFixed(layers, origBaseY, spacing) {
    var anchorY = origBaseY[0];
    for (var i = 1; i < layers.length; i++) {
        var targetY = anchorY + spacing * i;
        var curY = getBaselineY(layers[i]);
        var deltaY = targetY - curY;
        if (deltaY !== 0) {
            selectLayerById(layers[i].id, false);
            layers[i].translate(new UnitValue(0, 'px'), new UnitValue(deltaY, 'px'));
        }
    }
}

function distributeEven(layers, origBaseY) {
    if (layers.length < 3) return;
    var firstY = origBaseY[0]; var lastY = origBaseY[layers.length - 1];
    var step = (lastY - firstY) / (layers.length - 1);
    for (var i = 1; i < layers.length - 1; i++) {
        var targetY = firstY + step * i;
        var curY = getBaselineY(layers[i]);
        var deltaY = targetY - curY;
        if (deltaY !== 0) {
            selectLayerById(layers[i].id, false);
            layers[i].translate(new UnitValue(0, 'px'), new UnitValue(deltaY, 'px'));
        }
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

function parseNum(str, def) {
    if (def === undefined) def = 0;
    str = String(str).replace(/,/g, '.').replace(/[^\d.\-]/g, '');
    var parts = str.split('.'); str = parts[0] ? parts[0] + '.' + parts.slice(1).join('') : '';
    str = str.substr(0, 1) + str.substr(1).replace(/-/g, '');
    var n = parseFloat(str); return isNaN(n) ? def : n;
}

try { main(); } catch (e) { alert('Error: ' + e.message); }
