import {selectFilm} from '../../filters/film';
import {FilmLayer} from '../../filters/filmRender';
import {RetouchLoupe, BrushRing} from '../../components/Filters/RetouchLoupe';
import {CompareRow} from '../../components/Filters/CompareRow';
import {EditorHeader} from '../../components/Filters/EditorHeader';
import {ColorSlider} from '../../components/Filters/ColorSlider';
import {EditorToolRail} from '../../components/Filters/EditorToolRail';
import {verticalStretchEffect} from '../../filters/verticalStretch';
import {defaultVerticalStretch, hasVerticalStretch, previewStretchEdges, sourceStretchY, type VerticalStretch} from '../../filters/verticalStretchModel';
import {VerticalStretchControls, VerticalStretchGuides} from '../../components/Filters/VerticalStretchControls';
import {innerMouthContour, protectSkinMask} from '../../filters/skinMask';
import {clipBrushToFeature, makeBrushFeaturePath, makeBrushProtectionPaths, makeEyeProtectionPaths, featheredSkinMask, makeSkinMaskPath, protectBrushPath, protectedRoundedPath} from '../../filters/skinMaskPath';
import {Alert, Pressable, Text, View} from '../../i18n/components';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, AppState, BackHandler, FlatList, Modal, PanResponder, PixelRatio, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {useCanvasRef, BlurMask, Canvas, Circle, ColorMatrix, Group, FilterMode, Image as SkiaImage, ImageShader, Line, Mask, MipmapMode, Paint, Path, Rect, RoundedRect, RuntimeShader, Shader, Skia, useImage, type SkImage} from '@shopify/react-native-skia';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ArrowUpDown, Bandage, Minimize2, Eraser, Eye, Focus, Heart, MoveDown, ScanFace, ScanLine, Smile, SunMoon, Blend, ChevronDown, ChevronUp, Contrast, Crop, Droplets, Ellipsis, FlipHorizontal2, Moon, Proportions, Redo2, RotateCw, SlidersHorizontal, Sparkles, Sun, SunDim, Thermometer, Undo2, WandSparkles, type LucideIcon} from 'lucide-react-native';
import {detectFaces} from '../../utils/faceDetection';
import {cropAspectRatio, darkCircleMatrix, editMatrix, filterCategories, filterMatrix, filters, fitAspectWithin, identity, initialAdjustments, initialGeometry, initialRetouch, localizedBrightnessMatrix, localizedRosyMatrix, positionedCropRect, repositionCropFromDisplayDrag, straightenCoverScale, type CropAspect, type ExportOptions, type FaceRegion, type ManualBrushStroke, type ManualBrushTool, type ManualWarpStroke, type ManualWarpTool, type PhotoAdjustments, type PhotoGeometry, type RetouchPoint, type RetouchSettings, type SkinMask} from '../../filters';
import {faceReshapeEffect, faceReshapeUniformBatches} from '../../filters/faceReshape';
import {mapOutputPointToReshapeSource, reshapePreviewBounds} from '../../filters/faceReshapeModel';
import {isSkinBrush, darkCircleLayers, addBrushDabs, appendBrushPoint, BRUSH_FEATHER_LAYERS, cancelDraftBrushForTouches, commitDraftBrush, eraseManualRetouch, featherLayerOpacity, healBlendLayers, makeWarpStroke, MAX_MANUAL_WARPS, smoothingBlurRadius} from '../../filters/manualRetouch';
import {automaticSmoothingParameters, skinSmoothingEffect, skinSmoothingUniforms} from '../../filters/skinSmoothing';
import {colors, radii} from '../../theme';
import {appendEditorHistory, centerEditorPoint, clampEditorPan, clampEditorZoom, zoomFromPinch} from '../../utils/editorViewport';
import {invertPerspectiveMatrix, perspectiveMatrix, projectPerspectivePoint} from '../../utils/perspective';
import {saveEditorDraft, type EditorDraft, type EditorEditState, type EditorFaceValues} from '../../store/editorDraft';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {oneTapBeautyValues} from '../../utils/oneTapBeauty';

const FAVORITE_FILTERS_KEY = '@bfcam/favorite-filters/v1';
const RECENT_FILTERS_KEY = '@bfcam/recent-filters/v1';

type Props = {
  photoId: string;
  usedSmartComposition: boolean;
  requirePremiumAccess: (photoId?: string) => boolean;
  path: string;
  previewPath?: string;
  sourceWidth?: number;
  sourceHeight?: number;
  saving: boolean;
  sharing: boolean;
  exportProgress: number;
  trialPanel?: React.ReactNode;
  saveLabel: string;
  initialFilterIndex: number;
  initialFilterStrength: number;
  initialDraft?: EditorDraft | null;
  onCancel: () => void;
  onSave: (matrix: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: ExportOptions) => void;
  onShare: (matrix: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: ExportOptions) => void;
  onCancelExport: () => void;
};

type AdjustmentKey = keyof PhotoAdjustments;
type FaceRetouchValues = EditorFaceValues;
type EditState = EditorEditState;
type RetouchTool = 'smooth' | 'whiten' | 'rosy' | 'brightEyes' | 'teeth' | 'darkCircle' | 'slimFace' | 'chin' | 'largeEyes' | 'smallNose' | 'heal' | 'eraser';
type RetouchContourKey = 'FACE' | 'LEFT_EYE' | 'RIGHT_EYE' | 'LEFT_EYEBROW_TOP' | 'LEFT_EYEBROW_BOTTOM' | 'RIGHT_EYEBROW_TOP' | 'RIGHT_EYEBROW_BOTTOM' | 'UPPER_LIP_TOP' | 'UPPER_LIP_BOTTOM' | 'LOWER_LIP_TOP' | 'LOWER_LIP_BOTTOM' | 'NOSE_BRIDGE' | 'NOSE_BOTTOM';
type RetouchFace = {bounds: FaceRegion; yawAngle?: number; eyes: Array<{x: number; y: number}>; contours: Partial<Record<RetouchContourKey, Array<{x: number; y: number}>>>};
const adjustmentLabels: Record<AdjustmentKey, string> = {exposure: '曝光', contrast: '對比', saturation: '飽和', temperature: '色溫', highlights: '高光', shadows: '陰影', fade: '褪色'};
const adjustmentIcons: Record<AdjustmentKey, LucideIcon> = {
  exposure: Sun, contrast: Contrast, saturation: Droplets, temperature: Thermometer,
  highlights: SunDim, shadows: Moon, fade: Blend,
};
const combineContour = (top?: Array<{x: number; y: number}>, bottom?: Array<{x: number; y: number}>) => top?.length && bottom?.length ? [...top, ...[...bottom].reverse()] : [];
const skinMaskForFace = (face?: RetouchFace): SkinMask | null => {
  const outer = face?.contours.FACE;
  if (!outer?.length) return null;
  const exclusions = [face?.contours.LEFT_EYE ?? [], face?.contours.RIGHT_EYE ?? [], combineContour(face?.contours.LEFT_EYEBROW_TOP, face?.contours.LEFT_EYEBROW_BOTTOM), combineContour(face?.contours.RIGHT_EYEBROW_TOP, face?.contours.RIGHT_EYEBROW_BOTTOM), [...(face?.contours.UPPER_LIP_TOP ?? []), ...(face?.contours.UPPER_LIP_BOTTOM ?? []), ...(face?.contours.LOWER_LIP_TOP ?? []), ...(face?.contours.LOWER_LIP_BOTTOM ?? [])]];
  const mask = protectSkinMask(outer, exclusions, face?.yawAngle);
  if (!mask) return null;
  const mouthInterior = innerMouthContour(face?.contours.UPPER_LIP_BOTTOM, face?.contours.LOWER_LIP_TOP);
  return {...mask, mouthInterior};
};
const boundsForPoints = (points: Array<{x: number; y: number}>): FaceRegion | undefined => {
  if (points.length < 3) return undefined;
  const xs = points.map(point => point.x); const ys = points.map(point => point.y);
  const x = Math.min(...xs); const y = Math.min(...ys);
  return {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y};
};

function ReshapeLayerStack({uniforms, screenScale, children}: {screenScale: number; uniforms: ReturnType<typeof faceReshapeUniformBatches>; children: React.ReactNode}) {
  const effect = faceReshapeEffect;
  const bounds = useMemo(() => reshapePreviewBounds(uniforms), [uniforms]);
  if (!effect || !bounds) return <>{children}</>;
  const clip = Skia.XYWHRect(bounds.x, bounds.y, bounds.width, bounds.height);
  // Work in screen pixels so the image filter does not magnify a logical-pixel layer.
  const pixelScale = Math.max(1, screenScale);
  const warped = uniforms.reduceRight<React.ReactNode>((content, values, index) =>
    Number(values.faceCount) > 0 || Number(values.manualWarpCount) > 0
      ? <Group key={index} layer={<Paint><RuntimeShader source={effect} uniforms={{...values, pixelScale}} /></Paint>}>{content}</Group>
      : content, <Group transform={[{scale: pixelScale}]}>{children}</Group>);
  return <><Group clip={clip} invertClip>{children}</Group><Group clip={clip}>
    <Group transform={[{scale: 1 / pixelScale}]}>{warped}</Group>
  </Group></>;
}

export function EditorScreen({trialPanel, photoId, usedSmartComposition, requirePremiumAccess, path, previewPath, sourceWidth, sourceHeight, saving, sharing, exportProgress, saveLabel, initialFilterIndex, initialFilterStrength, initialDraft, onCancel, onSave, onShare, onCancelExport}: Props) {
  const insets = useSafeAreaInsets();
  const {width, height} = useWindowDimensions();
  const [section, setSection] = useState<'filters' | 'retouch' | 'adjust' | 'crop' | 'stretch'>('filters');
  const [originalUnavailable, setOriginalUnavailable] = useState(false);
  const [inspectingOriginal, setInspectingOriginal] = useState(false);
  const previewImage = useImage(`file://${previewPath ?? path}`);
  const needsOriginal = !!previewPath && previewPath !== path
    && (previewImage?.width() !== sourceWidth || previewImage?.height() !== sourceHeight);
  const wantsOriginal = (inspectingOriginal || section === 'retouch') && needsOriginal && !originalUnavailable;
  const [loadedOriginal, setLoadedOriginal] = useState<{path: string; image: SkImage} | null>(null);
  useEffect(() => {
    if (!wantsOriginal) {
      setLoadedOriginal(null);
      return;
    }
    let active = true;
    void Skia.Data.fromURI(`file://${path}`).then(data => {
      if (!active) return;
      const decoded = Skia.Image.MakeImageFromEncoded(data);
      if (decoded) setLoadedOriginal({path, image: decoded});
      else setOriginalUnavailable(true);
    }).catch(() => {
      if (active) setOriginalUnavailable(true);
    });
    return () => {active = false;};
  }, [path, wantsOriginal]);

  useEffect(() => {
    if (!originalUnavailable || !inspectingOriginal) return;
    setInspectingOriginal(false);
    setEditZoom(1);
    setEditPan({x: 0, y: 0});
    Alert.alert('無法載入原始像素');
  }, [inspectingOriginal, originalUnavailable]);

  const originalImage = wantsOriginal && loadedOriginal?.path === path ? loadedOriginal.image : null;
  const image = originalImage ?? previewImage;
  const loadingOriginal = wantsOriginal && !originalImage;
  const sourceImageWidth = sourceWidth ?? image?.width() ?? 0;
  const sourceImageHeight = sourceHeight ?? image?.height() ?? 0;
  const initialState = useMemo<EditState>(() => initialDraft?.path === path ? initialDraft.edit : ({filterIndex: initialFilterIndex, strength: initialFilterStrength, adjustments: initialAdjustments, geometry: initialGeometry, oneTapEnabled: false, beautyIntensity: 1, feather: 1, retouchByFace: {}, healSpots: [], brushStrokes: [], warpStrokes: []}), [initialDraft, initialFilterIndex, initialFilterStrength, path]);
  const [edit, setEdit] = useState(initialState);
  const [undoStack, setUndoStack] = useState<EditState[]>([]);
  const [redoStack, setRedoStack] = useState<EditState[]>([]);
  const [editorToolLabel, setEditorToolLabel] = useState('');
  const [colorDraft, setColorDraft] = useState<{target: 'strength' | AdjustmentKey; value: number} | null>(null);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const discardPromptOpen = useRef(false);
  const [faceAnalysis, setFaceAnalysis] = useState<'detecting' | 'ready' | 'empty' | 'error'>('detecting');
  const [retouchFaces, setRetouchFaces] = useState<RetouchFace[]>([]);
  const [selectedFaceIndex, setSelectedFaceIndex] = useState(0);
  const [beautyScope, setBeautyScope] = useState<'all' | 'selected'>('all');
  const [retouchTool, setRetouchTool] = useState<RetouchTool>('smooth');
  const [healSource, setHealSource] = useState<RetouchPoint | null>(null);
  const [pickingHealSource, setPickingHealSource] = useState(true);
  const [healBrushSize, setHealBrushSize] = useState(.028);
  const [manualBrushSize, setManualBrushSize] = useState(.035);
  const [manualStrength, setManualStrength] = useState(.8);
  const [manualBarWidth, setManualBarWidth] = useState(1);
  const [beautyBarWidth, setBeautyBarWidth] = useState(1);
  const [featherBarWidth, setFeatherBarWidth] = useState(1);
  const [brushSizeBarWidth, setBrushSizeBarWidth] = useState(1);
  const [editZoom, setEditZoom] = useState(1);
  const [editPan, setEditPan] = useState({x: 0, y: 0});
  const editZoomRef = useRef(1); const editPanRef = useRef(editPan);
  editZoomRef.current = editZoom; editPanRef.current = editPan;
  const dragPanStart = useRef(editPan);
  const pinchStart = useRef({distance: 0, scale: 1, centerX: 0, centerY: 0, panX: 0, panY: 0});
  const cropGestureStart = useRef({original: null as EditState | null, geometry: initialGeometry, latest: initialGeometry, distance: 0, pinching: false});
  const strokeStart = useRef<RetouchPoint | null>(null);
  const draftWarpRef = useRef<ManualWarpStroke | null>(null);
  const [draftWarp, setDraftWarp] = useState<ManualWarpStroke | null>(null);
  const draftBrushRef = useRef<ManualBrushStroke | null>(null);
  const [draftBrush, setDraftBrush] = useState<ManualBrushStroke | null>(null);
  const photoCanvas = useCanvasRef();
  const [brushCursor, setBrushCursor] = useState<RetouchPoint | null>(null);
  const [sizingBrush, setSizingBrush] = useState(false);
  const draftErasePointsRef = useRef<RetouchPoint[]>([]);
  const healGestureMoved = useRef(false);
  const [category, setCategory] = useState('全部');
  const [favoriteFilterNames, setFavoriteFilterNames] = useState<string[]>([]);
  const [recentFilterNames, setRecentFilterNames] = useState<string[]>([]);
  const [adjustmentTool, setAdjustmentTool] = useState<AdjustmentKey>('exposure');
  const [cropBarWidths, setCropBarWidths] = useState<Partial<Record<'cropZoom' | 'cropOffsetX' | 'cropOffsetY' | 'straighten' | 'perspectiveVertical' | 'perspectiveHorizontal', number>>>({});
  const [comparing, setComparing] = useState(false);
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitPosition, setSplitPosition] = useState(.5);
  const [showMore, setShowMore] = useState(false);
  const [showExportSettings, setShowExportSettings] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const initialExportQuality = initialDraft?.path === path ? initialDraft.exportQuality : 95;
  const initialExportMaxDimension = initialDraft?.path === path ? initialDraft.exportMaxDimension : null;
  const [exportQuality, setExportQuality] = useState<ExportOptions['quality']>(initialExportQuality);
  const [exportMaxDimension, setExportMaxDimension] = useState<ExportOptions['maxDimension']>(initialExportMaxDimension);
  const initialPreserveMetadata = initialDraft?.path === path ? initialDraft.preserveMetadata : false;
  const initialIncludeLocation = initialDraft?.path === path ? initialDraft.includeLocation : false;
  const [preserveMetadata, setPreserveMetadata] = useState(initialPreserveMetadata);
  const [includeLocation, setIncludeLocation] = useState(initialIncludeLocation);
  const [cropMenu, setCropMenu] = useState<'aspect' | 'transform' | 'perspective' | 'position'>('aspect');
  const [filterStrengthOpen, setFilterStrengthOpen] = useState(false);
  const [retouchSettingsOpen, setRetouchSettingsOpen] = useState(false);
  const categories = useMemo(() => ['全部', '收藏', '最近', ...filterCategories], []);
  const visibleFilters = category === '全部' ? filters : category === '收藏' ? favoriteFilterNames.map(name => filters.find(filter => filter.name === name)).filter((filter): filter is typeof filters[number] => Boolean(filter)) : category === '最近' ? recentFilterNames.map(name => filters.find(filter => filter.name === name)).filter((filter): filter is typeof filters[number] => Boolean(filter)) : filters.filter(filter => filter.category === category || (category === '底片' && filter === filters[0]));
  useEffect(() => {
    Promise.all([AsyncStorage.getItem(FAVORITE_FILTERS_KEY), AsyncStorage.getItem(RECENT_FILTERS_KEY)]).then(([favorites, recent]) => {
      try {if (favorites) setFavoriteFilterNames(JSON.parse(favorites));} catch {}
      try {if (recent) setRecentFilterNames(JSON.parse(recent));} catch {}
    }).catch(() => undefined);
  }, []);
  useEffect(() => {if (editZoom <= 1) setEditPan({x: 0, y: 0});}, [editZoom]);
  const {filterIndex, strength, adjustments, geometry} = edit;
  const [stretchDraft, setStretchDraft] = useState<VerticalStretch | null>(null);
  const verticalStretch = stretchDraft ?? geometry.verticalStretch ?? defaultVerticalStretch;
  const stretchToolOpen = toolsExpanded && section === 'stretch';
  const previewStrength = colorDraft?.target === 'strength' ? colorDraft.value : strength;
  const previewAdjustments = useMemo(() => colorDraft && colorDraft.target !== 'strength'
    ? {...adjustments, [colorDraft.target]: colorDraft.value} : adjustments, [adjustments, colorDraft]);
  const film = useMemo(() => selectFilm(filters[filterIndex].name, previewStrength), [filterIndex, previewStrength]);
  const matrixIndex = film ? 0 : filterIndex;
  const matrix = useMemo(() => editMatrix(matrixIndex, previewStrength, previewAdjustments), [matrixIndex, previewAdjustments, previewStrength]);
  useEffect(() => {setColorDraft(null);}, [section, toolsExpanded, adjustmentTool, filterStrengthOpen]);
  const retouchActive = toolsExpanded && section === 'retouch';
  const availableHeight = height - insets.top - insets.bottom;
  // Reserve room for the first brush slider above the fixed tabs on shorter screens.
  const previewRatio = retouchActive && availableHeight >= 740 ? .43 : .32;
  const previewMinimum = Math.max(72, Math.min(360, availableHeight * previewRatio));
  const [previewHeight, setPreviewHeight] = useState(0);
  const sourceCropRect = useMemo(() => image && sourceImageWidth > 0 && sourceImageHeight > 0 ? positionedCropRect(sourceImageWidth, sourceImageHeight, geometry.cropAspect, geometry.rotation, geometry.cropZoom, geometry.cropOffsetX, geometry.cropOffsetY) : null, [geometry.cropAspect, geometry.cropOffsetX, geometry.cropOffsetY, geometry.cropZoom, geometry.rotation, image, sourceImageHeight, sourceImageWidth]);
  const sourceCropWidth = sourceCropRect ? sourceCropRect.endX - sourceCropRect.startX : Math.max(1, width);
  const sourceCropHeight = sourceCropRect ? sourceCropRect.endY - sourceCropRect.startY : Math.max(1, previewHeight);
  const outputHeight = sourceCropRect ? Math.round(geometry.rotation % 180 === 0 ? sourceCropHeight : sourceCropWidth) : undefined;
  const displayedCropAspect = geometry.rotation % 180 === 0 ? sourceCropWidth / sourceCropHeight : sourceCropHeight / sourceCropWidth;
  const viewportWidth = Math.max(1, width - insets.left - insets.right);
  const cropPreview = fitAspectWithin(Math.max(0, viewportWidth - 8), Math.max(0, previewHeight - 4), displayedCropAspect);
  const previewCanvasWidth = geometry.rotation % 180 === 0 ? cropPreview.width : cropPreview.height;
  const previewCanvasHeight = geometry.rotation % 180 === 0 ? cropPreview.height : cropPreview.width;
  const straightenScale = straightenCoverScale(previewCanvasWidth, previewCanvasHeight, geometry.straighten);
  const previewPerspectiveMatrix = useMemo(() => perspectiveMatrix(previewCanvasWidth, previewCanvasHeight, geometry.perspectiveVertical, geometry.perspectiveHorizontal), [geometry.perspectiveHorizontal, geometry.perspectiveVertical, previewCanvasHeight, previewCanvasWidth]);
  const inversePreviewPerspectiveMatrix = useMemo(() => invertPerspectiveMatrix(previewPerspectiveMatrix), [previewPerspectiveMatrix]);
  const previewPlacement = [
    {translateX: (cropPreview.width - previewCanvasWidth) / 2},
    {translateY: (cropPreview.height - previewCanvasHeight) / 2},
  ];
  const previewOrigin = {x: previewCanvasWidth / 2, y: previewCanvasHeight / 2};
  const previewTransform = [{translateX: editPan.x}, {translateY: editPan.y}, {scale: editZoom * straightenScale}, {scaleX: geometry.mirrored ? -1 : 1}, {rotate: (geometry.rotation + geometry.straighten) * Math.PI / 180}];
  const splitViewportX = cropPreview.width * splitPosition;
  const stretchHeight = cropPreview.height * editZoom;
  const previewPixelRatio = PixelRatio.get();
  const previewPixelHeight = stretchHeight * previewPixelRatio;
  const stretchWindow = useMemo(() => previewStretchEdges(verticalStretch, outputHeight, previewPixelHeight),
    [verticalStretch, outputHeight, previewPixelHeight]);
  const previewStretchEnabled = !comparing && !(toolsExpanded && section === 'crop') && hasVerticalStretch(stretchWindow);
  const stretchTop = (cropPreview.height - stretchHeight) / 2 + editPan.y;
  const stretchLayer = previewStretchEnabled && verticalStretchEffect && stretchHeight > 0
    ? <Paint><RuntimeShader source={verticalStretchEffect} uniforms={{top: stretchTop * previewPixelRatio, height: previewPixelHeight, edges: stretchWindow, rowStep: Math.max(1, previewPixelHeight / (outputHeight || previewPixelHeight))}} /></Paint>
    : undefined;
  const previewMapping = useMemo(() => {
    if (!image) return null;
    if (!sourceCropRect) return null;
    const scale = previewCanvasWidth / sourceCropWidth;
    const offsetX = -sourceCropRect.startX * scale;
    const offsetY = -sourceCropRect.startY * scale;
    return {scale, offsetX, offsetY};
  }, [image, previewCanvasWidth, sourceCropRect, sourceCropWidth]);
  const pixelZoom = previewMapping && !geometry.perspectiveHorizontal && !geometry.perspectiveVertical
    ? 1 / (previewMapping.scale * PixelRatio.get() * straightenScale)
    : 0;
  const canInspectPixels = Number.isFinite(pixelZoom) && pixelZoom >= 1;
  const maxEditZoom = canInspectPixels ? Math.max(5, pixelZoom) : 5;
  useEffect(() => {
    setEditPan(current => clampEditorPan(current.x, current.y, editZoom, cropPreview.width, cropPreview.height, maxEditZoom));
  }, [cropPreview.width, cropPreview.height, editZoom, maxEditZoom]);
  const previewImageRect = useMemo(() => image && previewMapping ? {x: previewMapping.offsetX, y: previewMapping.offsetY, width: sourceImageWidth * previewMapping.scale, height: sourceImageHeight * previewMapping.scale} : {x: 0, y: 0, width: previewCanvasWidth, height: previewCanvasHeight}, [image, previewCanvasHeight, previewCanvasWidth, previewMapping, sourceImageHeight, sourceImageWidth]);
  const healSpotClips = useMemo(() => previewMapping ? edit.healSpots.map(spot => {const layers = healBlendLayers(edit.feather, spot.strength); return {layers, clips: layers.map(layer => Skia.RRectXY(Skia.XYWHRect(previewMapping.offsetX + (spot.x - spot.radius * layer.radius) * previewMapping.scale, previewMapping.offsetY + (spot.y - spot.radius * layer.radius) * previewMapping.scale, spot.radius * layer.radius * 2 * previewMapping.scale, spot.radius * layer.radius * 2 * previewMapping.scale), spot.radius * layer.radius * previewMapping.scale, spot.radius * layer.radius * previewMapping.scale))};}) : [], [edit.feather, edit.healSpots, previewMapping]);
  const brushProtection = useMemo(() => {
    if (!previewMapping) return {skin: [], eyes: [], brightEyes: null, teeth: null};
    const {scale, offsetX, offsetY} = previewMapping;
    const faces = retouchFaces.map(face => ({region: face.bounds, skinMask: skinMaskForFace(face) ?? undefined}));
    const map = (points: RetouchPoint[]) => points.map(({x, y}) => ({x: offsetX + x * scale, y: offsetY + y * scale}));
    return {
      skin: makeBrushProtectionPaths(faces, map),
      eyes: makeEyeProtectionPaths(faces, map),
      brightEyes: makeBrushFeaturePath(faces, 'eyes', map),
      teeth: makeBrushFeaturePath(faces, 'teeth', map),
    };
  }, [previewMapping, retouchFaces]);
  useEffect(() => () => {
    [...brushProtection.skin, ...brushProtection.eyes].forEach(path => path.dispose());
    brushProtection.brightEyes?.dispose();
    brushProtection.teeth?.dispose();
  }, [brushProtection]);
  const previewBrushStrokes = useMemo(() => {
    if (!previewMapping) return [];
    return [...edit.brushStrokes, ...(draftBrush ? [draftBrush] : [])].map(stroke => {
      const paths = BRUSH_FEATHER_LAYERS.map(layer => {
        const builder = Skia.PathBuilder.Make();
        addBrushDabs(builder, stroke.points, stroke.radius * layer.radius, previewMapping.scale, previewMapping.offsetX, previewMapping.offsetY);
        const pathValue = builder.detach();
        builder.dispose();
        if (isSkinBrush(stroke.tool)) return protectBrushPath(pathValue, brushProtection.skin);
        if (stroke.tool === 'darkCircle') return protectBrushPath(pathValue, brushProtection.eyes);
        if (stroke.tool === 'brightEyes') return clipBrushToFeature(pathValue, brushProtection.brightEyes);
        if (stroke.tool === 'teethWhitening') return clipBrushToFeature(pathValue, brushProtection.teeth);
        return pathValue;
      });
      const effectMatrix = stroke.tool === 'darkCircle' ? darkCircleMatrix(matrix, stroke.strength) : stroke.tool === 'rosy' ? localizedRosyMatrix(matrix, stroke.strength) : localizedBrightnessMatrix(matrix, stroke.tool === 'whitening' ? stroke.strength * .72 : stroke.tool === 'teethWhitening' ? stroke.strength * .85 : stroke.tool === 'brightEyes' ? stroke.strength * .7 : 0);
      return {stroke, paths, matrix: effectMatrix};
    });
  }, [brushProtection, draftBrush, edit.brushStrokes, matrix, previewMapping]);
  useEffect(() => () => previewBrushStrokes.forEach(item => item.paths.forEach(brushPath => brushPath.dispose())), [previewBrushStrokes]);
  const previewFaceEffects = useMemo(() => {
    if (!previewMapping) return [];
    const regionClip = (region: FaceRegion, radius = .5) => {const rect = Skia.XYWHRect(previewMapping.offsetX + region.x * previewMapping.scale, previewMapping.offsetY + region.y * previewMapping.scale, region.width * previewMapping.scale, region.height * previewMapping.scale); return Skia.RRectXY(rect, rect.width * radius, rect.height * radius);};
    const mapPoints = (points: Array<{x: number; y: number}>) => points.map(point => ({x: previewMapping.offsetX + point.x * previewMapping.scale, y: previewMapping.offsetY + point.y * previewMapping.scale}));
    return retouchFaces.map((face, index) => {
      const values = edit.oneTapEnabled ? edit.retouchByFace[index] ?? initialRetouch : initialRetouch;
      const mappedBounds = {x: previewMapping.offsetX + face.bounds.x * previewMapping.scale, y: previewMapping.offsetY + face.bounds.y * previewMapping.scale, width: face.bounds.width * previewMapping.scale, height: face.bounds.height * previewMapping.scale};
      const mask = skinMaskForFace(face);
      let clip: ReturnType<typeof Skia.RRectXY> | ReturnType<typeof Skia.Path.Make> = regionClip(face.bounds, .45);
      let ownedPath: ReturnType<typeof Skia.Path.Make> | null = null;
      if (mask) {ownedPath = makeSkinMaskPath(mask, mapPoints); clip = ownedPath;}
      const feather = ownedPath && (values.smoothing > 0 || values.whitening > 0 || values.rosy > 0)
        ? featheredSkinMask(ownedPath, mappedBounds.width) : null;
      const protectedEyes = values.darkCircle > 0 && mask ? makeEyeProtectionPaths([{skinMask: mask}], mapPoints) : [];
      const underEyes = values.darkCircle > 0 ? face.eyes.flatMap(eye => darkCircleLayers({x: eye.x - face.bounds.width * .13, y: eye.y + face.bounds.height * .025, width: face.bounds.width * .26, height: face.bounds.height * .105}).map(({
        region, opacity,
      }) => ({
        clip: protectedRoundedPath(regionClip(region), protectedEyes),
        opacity,
      }))) : [];
      protectedEyes.forEach(path => path.dispose());
      const eyeHighlight = mask && values.brightEyes > 0 ? makeBrushFeaturePath([{skinMask: mask}], 'eyes', mapPoints) : null;
      const toothHighlight = mask && values.teethWhitening > 0 ? makeBrushFeaturePath([{skinMask: mask}], 'teeth', mapPoints) : null;
      return {values: {...values, smoothing: mask?.exclusions.length === 6 ? values.smoothing : 0}, clip, ownedPath, feather, mappedBounds, underEyes, eyeHighlight, toothHighlight, whiteningMatrix: localizedBrightnessMatrix(matrix, values.whitening * .72), rosyMatrix: localizedRosyMatrix(matrix, values.rosy), darkCircleMatrix: darkCircleMatrix(matrix, values.darkCircle), brightEyesMatrix: localizedBrightnessMatrix(matrix, values.brightEyes * .7), teethMatrix: localizedBrightnessMatrix(matrix, values.teethWhitening * .85)};
    });
  }, [edit.oneTapEnabled, edit.retouchByFace, matrix, previewMapping, retouchFaces]);
  useEffect(() => () => previewFaceEffects.forEach(effect => {
    effect.ownedPath?.dispose();
    effect.feather?.inset.dispose();
    effect.eyeHighlight?.dispose();
    effect.toothHighlight?.dispose();
    effect.underEyes.forEach(({clip}) => clip.dispose());
  }), [previewFaceEffects]);
  const inspectFacePixels = () => {
    setOriginalUnavailable(false);
    setInspectingOriginal(true);
    setEditZoom(pixelZoom);
    const bounds = previewFaceEffects[selectedFaceIndex]?.mappedBounds;
    if (!bounds) {
      setEditPan({x: 0, y: 0});
      return;
    }
    const offset = {
      x: bounds.x + (bounds.width - previewCanvasWidth) / 2,
      y: bounds.y + (bounds.height - previewCanvasHeight) / 2,
    };
    setEditPan(centerEditorPoint(offset, cropPreview, pixelZoom, geometry.rotation + geometry.straighten, geometry.mirrored, straightenScale));
  };
  const retouchSettings = useMemo<RetouchSettings>(() => ({healSpots: edit.healSpots, brushStrokes: edit.brushStrokes, warpStrokes: edit.warpStrokes, feather: edit.feather, faces: retouchFaces.map((face, index) => {
    const values = edit.oneTapEnabled ? edit.retouchByFace[index] ?? initialRetouch : initialRetouch;
    const skinMask = skinMaskForFace(face) ?? undefined;
    return {
      region: face.bounds,
      skinMask,
      eyes: face.eyes.map(eye => ({x: eye.x - face.bounds.width * .14, y: eye.y - face.bounds.height * .075, width: face.bounds.width * .28, height: face.bounds.height * .15})),
      nose: boundsForPoints([...(face.contours.NOSE_BRIDGE ?? []), ...(face.contours.NOSE_BOTTOM ?? [])]),
      mouth: boundsForPoints([...(face.contours.UPPER_LIP_TOP ?? []), ...(face.contours.LOWER_LIP_BOTTOM ?? [])]),
      underEyes: face.eyes.map(eye => ({x: eye.x - face.bounds.width * .13, y: eye.y + face.bounds.height * .025, width: face.bounds.width * .26, height: face.bounds.height * .105})),
      ...values,
      smoothing: skinMask?.exclusions.length === 6 ? values.smoothing : 0,
    };
  }).filter(face => edit.brushStrokes.length > 0 || face.smoothing > 0 || face.whitening > 0 || face.rosy > 0 || face.brightEyes > 0 || face.teethWhitening > 0 || face.darkCircle > 0 || face.slimFace > 0 || face.chin > 0 || face.largeEyes > 0 || face.smallNose > 0)}), [edit.brushStrokes, edit.feather, edit.healSpots, edit.oneTapEnabled, edit.retouchByFace, edit.warpStrokes, retouchFaces]);
  const previewReshapeUniforms = useMemo(() => {
    if (!previewMapping) return faceReshapeUniformBatches([]);
    const mapRegion = (region: FaceRegion): FaceRegion => ({x: previewMapping.offsetX + region.x * previewMapping.scale, y: previewMapping.offsetY + region.y * previewMapping.scale, width: region.width * previewMapping.scale, height: region.height * previewMapping.scale});
    const mapWarp = (stroke: ManualWarpStroke): ManualWarpStroke => ({...stroke, x: previewMapping.offsetX + stroke.x * previewMapping.scale, y: previewMapping.offsetY + stroke.y * previewMapping.scale, dx: stroke.dx * previewMapping.scale, dy: stroke.dy * previewMapping.scale, radius: stroke.radius * previewMapping.scale});
    return faceReshapeUniformBatches(retouchSettings.faces.map(face => ({...face, region: mapRegion(face.region), eyes: face.eyes.map(mapRegion), nose: face.nose ? mapRegion(face.nose) : undefined, mouth: face.mouth ? mapRegion(face.mouth) : undefined, underEyes: face.underEyes.map(mapRegion)})), 1, [...retouchSettings.warpStrokes, ...(draftWarp ? [draftWarp] : [])].map(mapWarp));
  }, [draftWarp, previewMapping, retouchSettings.faces, retouchSettings.warpStrokes]);
  const previewDraftWarp = useMemo(() => !draftWarp || !previewMapping ? null : {
    x: previewMapping.offsetX + draftWarp.x * previewMapping.scale,
    y: previewMapping.offsetY + draftWarp.y * previewMapping.scale,
    endX: previewMapping.offsetX + (draftWarp.x + draftWarp.dx) * previewMapping.scale,
    endY: previewMapping.offsetY + (draftWarp.y + draftWarp.dy) * previewMapping.scale,
    radius: draftWarp.radius * previewMapping.scale,
  }, [draftWarp, previewMapping]);
  const healSourcePreview = useMemo(() => {
    if (!healSource || !previewMapping || !image) return null;
    const sourceX = previewMapping.offsetX + healSource.x * previewMapping.scale;
    const sourceY = previewMapping.offsetY + healSource.y * previewMapping.scale;
    const radius = 27;
    const centerX = Math.max(radius + 5, Math.min(previewCanvasWidth - radius - 5, sourceX + (sourceX < previewCanvasWidth / 2 ? 48 : -48)));
    const centerY = Math.max(radius + 5, Math.min(previewCanvasHeight - radius - 5, sourceY - 48));
    const zoom = 2.4;
    return {sourceX, sourceY, centerX, centerY, radius, imageX: centerX - healSource.x * previewMapping.scale * zoom, imageY: centerY - healSource.y * previewMapping.scale * zoom, imageWidth: sourceImageWidth * previewMapping.scale * zoom, imageHeight: sourceImageHeight * previewMapping.scale * zoom};
  }, [healSource, image, previewCanvasHeight, previewCanvasWidth, previewMapping, sourceImageHeight, sourceImageWidth]);
  const commit = useCallback((next: EditState) => {setUndoStack(stack => appendEditorHistory(stack, edit)); setRedoStack([]); setEdit(next);}, [edit]);
  const commitStretch = (value: VerticalStretch) => {
    const previous = geometry.verticalStretch ?? defaultVerticalStretch;
    if (previous.start === value.start && previous.end === value.end && previous.amount === value.amount) return;
    commit({...edit, geometry: {...geometry, verticalStretch: value}});
  };
  const openStretch = () => {
    setSection('stretch'); setToolsExpanded(true);
    setEditZoom(1);
    setEditPan({x: 0, y: 0});
  };
  const hasUnsavedChanges = edit !== initialState || exportQuality !== initialExportQuality || exportMaxDimension !== initialExportMaxDimension || preserveMetadata !== initialPreserveMetadata || includeLocation !== initialIncludeLocation;
  useEffect(() => {
    if (!hasUnsavedChanges || saving || sharing) return;
    const timer = setTimeout(() => saveEditorDraft({version: 3, path, photoId, usedSmartComposition, edit, exportQuality, exportMaxDimension, preserveMetadata, includeLocation, updatedAt: Date.now()}).catch(() => undefined), 350);
    return () => clearTimeout(timer);
  }, [edit, exportMaxDimension, exportQuality, hasUnsavedChanges, includeLocation, path, preserveMetadata, saving, sharing]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active' && hasUnsavedChanges) void saveEditorDraft({version:3,path,photoId,usedSmartComposition,edit,exportQuality,exportMaxDimension,preserveMetadata,includeLocation,updatedAt:Date.now()}).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [path, edit, exportQuality, exportMaxDimension, preserveMetadata, includeLocation, hasUnsavedChanges]);
  const submittingExport = useRef(false);
  const submitExport = async (operation: 'save' | 'share') => {
    if (saving || sharing || submittingExport.current || colorDraft || stretchDraft) return;
    submittingExport.current = true;
    try {
      await saveEditorDraft({version:3,path,photoId,usedSmartComposition,edit,exportQuality,exportMaxDimension,preserveMetadata,includeLocation,updatedAt:Date.now()});
      const options={quality:exportQuality,maxDimension:exportMaxDimension,preserveMetadata,includeLocation};
      (operation === 'save' ? onSave : onShare)(matrix,geometry,retouchSettings,{...options, film});
    } catch {
      Alert.alert('無法保存草稿', '編輯仍保留在畫面，請釋放儲存空間後重試。');
    } finally {
      submittingExport.current = false;
    }
  };
  const requestCancel = useCallback(() => {
    if (saving || sharing || submittingExport.current || discardPromptOpen.current) return;
    if (!hasUnsavedChanges) {
      onCancel();
      return;
    }
    discardPromptOpen.current = true;
    const closePrompt = () => {discardPromptOpen.current = false;};
    Alert.alert('放棄目前修改？', '尚未儲存的修圖內容會消失。', [
      {text: '繼續編輯', style: 'cancel', onPress: closePrompt},
      {text: '放棄修改', style: 'destructive', onPress: () => {closePrompt(); onCancel();}},
    ], {onDismiss: closePrompt});
  }, [hasUnsavedChanges, onCancel, saving, sharing]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {requestCancel(); return true;});
    return () => subscription.remove();
  }, [requestCancel]);
  const stepAdjustment = (step: -1 | 1) => {
    const percent = Math.round(adjustments[adjustmentTool] * 100) + step;
    setAdjustment(adjustmentTool, Math.max(-100, Math.min(100, percent)) / 100);
  };
  const setAdjustment = (key: AdjustmentKey, value: number) => {
    if (value !== adjustments[key]) commit({...edit, adjustments: {...adjustments, [key]: value}});
  };
  const updateCropFromPosition = (key: 'cropZoom' | 'cropOffsetX' | 'cropOffsetY' | 'perspectiveVertical' | 'perspectiveHorizontal', locationX: number) => {
    const ratio = Math.max(0, Math.min(1, locationX / Math.max(1, cropBarWidths[key] ?? 1)));
    const value = key === 'cropZoom' ? 1 + ratio * 2 : ratio * 2 - 1;
    setEdit(current => ({...current, geometry: {...current.geometry, [key]: value}}));
  };
  const updateStraighten = (locationX: number) => {
    const ratio = Math.max(0, Math.min(1, locationX / Math.max(1, cropBarWidths.straighten ?? 0)));
    setEdit(current => ({...current, geometry: {...current.geometry, straighten: ratio * 30 - 15}}));
  };
  const beginCropDrag = (key: 'cropZoom' | 'cropOffsetX' | 'cropOffsetY' | 'perspectiveVertical' | 'perspectiveHorizontal', locationX: number) => {
    setUndoStack(stack => appendEditorHistory(stack, edit));
    setRedoStack([]);
    updateCropFromPosition(key, locationX);
  };
  const cropGesture = useMemo(() => {
    const pinchDistance = ([first, second]: ReadonlyArray<{pageX: number; pageY: number}>) =>
      first && second ? Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY) : 0;

    const beginPinch = (distance: number) => {
      const start = cropGestureStart.current;
      start.geometry = start.latest;
      start.distance = distance;
      start.pinching = true;
    };

    const applyGeometry = (geometry: PhotoGeometry) => {
      const start = cropGestureStart.current;
      if (start.latest.cropZoom === geometry.cropZoom &&
          start.latest.cropOffsetX === geometry.cropOffsetX &&
          start.latest.cropOffsetY === geometry.cropOffsetY) return;
      const original = start.original;
      if (original) {
        start.original = null;
        setUndoStack(stack => appendEditorHistory(stack, original));
        setRedoStack([]);
      }
      start.latest = geometry;
      setEdit(current => ({...current, geometry}));
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: event => {
        const distance = pinchDistance(event.nativeEvent.touches);
        cropGestureStart.current = {
          original: edit, geometry: edit.geometry, latest: edit.geometry, distance, pinching: distance > 0,
        };
      },
      onPanResponderStart: event => {
        const distance = pinchDistance(event.nativeEvent.touches);
        if (!cropGestureStart.current.pinching && distance > 0) beginPinch(distance);
      },
      onPanResponderMove: (event, gesture) => {
        if (!image || !previewMapping) return;
        const start = cropGestureStart.current;
        const distance = pinchDistance(event.nativeEvent.touches);
        if (distance > 0) {
          if (!start.pinching) beginPinch(distance);
          applyGeometry({...start.latest, cropZoom: zoomFromPinch(start.geometry.cropZoom, start.distance, distance, 3)});
        } else if (!start.pinching) {
          const origin = start.geometry;
          const offsets = repositionCropFromDisplayDrag(origin, sourceImageWidth, sourceImageHeight, gesture.dx, gesture.dy, previewMapping.scale);
          applyGeometry({...origin, ...offsets});
        }
      },
    });
  }, [edit, image, previewMapping, sourceImageHeight, sourceImageWidth]);
  const undo = () => {const previous = undoStack[undoStack.length - 1]; if (!previous) return; setUndoStack(stack => stack.slice(0, -1)); setRedoStack(stack => [edit, ...stack].slice(0, 30)); setEdit(previous);};
  const redo = () => {const next = redoStack[0]; if (!next) return; setRedoStack(stack => stack.slice(1)); setUndoStack(stack => appendEditorHistory(stack, edit)); setEdit(next);};
  const closeMore = () => {
    setShowMore(false);
    setConfirmingReset(false);
  };
  const selectFilter = (index: number) => {
    if (index !== filterIndex) commit({...edit, filterIndex: index, strength: index !== 0 && strength === 0 ? 1 : strength});
    const next = [filters[index].name, ...recentFilterNames.filter(name => name !== filters[index].name)].slice(0, 12);
    setRecentFilterNames(next); AsyncStorage.setItem(RECENT_FILTERS_KEY, JSON.stringify(next)).catch(() => undefined);
  };
  const toggleFavoriteFilter = (name: string) => {
    const next = favoriteFilterNames.includes(name) ? favoriteFilterNames.filter(item => item !== name) : [name, ...favoriteFilterNames];
    setFavoriteFilterNames(next); AsyncStorage.setItem(FAVORITE_FILTERS_KEY, JSON.stringify(next)).catch(() => undefined);
  };
  const oneTapRetouchValues = useCallback((scope: 'all' | 'selected', targetIndex = selectedFaceIndex, intensity = edit.beautyIntensity) => retouchFaces.reduce<Record<number, FaceRetouchValues>>((values, face, index) => {
    if (scope === 'selected' && index !== targetIndex) return values;
    const base = oneTapBeautyValues('natural', {eyes: face.eyes.length === 2, mouth: Boolean(face.contours.UPPER_LIP_TOP?.length && face.contours.LOWER_LIP_BOTTOM?.length), detailedSkin: (skinMaskForFace(face)?.exclusions.length ?? 0) === 6});
    values[index] = {
      ...(edit.retouchByFace[index] ?? initialRetouch),
      smoothing: Math.min(1, base.smoothing * intensity),
      whitening: Math.min(1, base.whitening * intensity),
      rosy: Math.min(1, base.rosy * intensity),
      brightEyes: Math.min(1, base.brightEyes * intensity),
      teethWhitening: Math.min(1, base.teethWhitening * intensity),
      darkCircle: Math.min(1, base.darkCircle * intensity),
    };
    return values;
  }, {}), [edit.beautyIntensity, edit.retouchByFace, retouchFaces, selectedFaceIndex]);
  const updateBeautyIntensity = (locationX: number) => {
    const intensity = Math.max(0, Math.min(1.5, locationX / Math.max(1, beautyBarWidth) * 1.5));
    setEdit(current => ({...current, beautyIntensity: intensity, retouchByFace: current.oneTapEnabled ? oneTapRetouchValues(beautyScope, selectedFaceIndex, intensity) : current.retouchByFace}));
  };
  const beginBeautyIntensity = (locationX: number) => {setUndoStack(stack => appendEditorHistory(stack, edit)); setRedoStack([]); updateBeautyIntensity(locationX);};
  const applyOneTapBeauty = () => {
    if (!edit.oneTapEnabled && !requirePremiumAccess(photoId)) return;
    if (edit.oneTapEnabled) {commit({...edit, oneTapEnabled: false}); return;}
    if (!retouchFaces.length) return;
    commit({...edit, retouchByFace: oneTapRetouchValues(beautyScope), oneTapEnabled: true});
  };
  const changeBeautyScope = (scope: 'all' | 'selected') => {
    setBeautyScope(scope);
    if (edit.oneTapEnabled) commit({...edit, retouchByFace: oneTapRetouchValues(scope)});
  };
  const selectRetouchFace = (index: number) => {
    setSelectedFaceIndex(index);
    if (edit.oneTapEnabled && beautyScope === 'selected') commit({...edit, retouchByFace: oneTapRetouchValues('selected', index)});
  };
  const brushTool = (tool: RetouchTool): ManualBrushTool | null => tool === 'smooth' ? 'smoothing' : tool === 'whiten' ? 'whitening' : tool === 'rosy' ? 'rosy' : tool === 'brightEyes' ? 'brightEyes' : tool === 'teeth' ? 'teethWhitening' : tool === 'darkCircle' ? 'darkCircle' : null;
  const warpTool = (tool: RetouchTool): ManualWarpTool | null => tool === 'slimFace' || tool === 'chin' || tool === 'largeEyes' || tool === 'smallNose' ? tool : null;
  const screenToSource = useCallback((locationX: number, locationY: number): RetouchPoint | null => {
    if (!image || !previewMapping) return null;
    const screenX = (locationX - cropPreview.width / 2 - editPanRef.current.x) / (editZoomRef.current * straightenScale);
    const photoHeight = cropPreview.height * editZoomRef.current;
    const photoTop = (cropPreview.height - photoHeight) / 2 + editPanRef.current.y;
    const mappedY = previewStretchEnabled && photoHeight > 0
      ? photoTop + sourceStretchY((locationY - photoTop) / photoHeight, stretchWindow) * photoHeight
      : locationY;
    const screenY = (mappedY - cropPreview.height / 2 - editPanRef.current.y) / (editZoomRef.current * straightenScale);
    const angle = -(geometry.rotation + geometry.straighten) * Math.PI / 180;
    const displayX = geometry.mirrored ? -screenX : screenX;
    const localX = displayX * Math.cos(angle) - screenY * Math.sin(angle);
    const localY = displayX * Math.sin(angle) + screenY * Math.cos(angle);
    const canvasX = localX + previewCanvasWidth / 2;
    const canvasY = localY + previewCanvasHeight / 2;
    const unprojected = projectPerspectivePoint(inversePreviewPerspectiveMatrix, {x: canvasX, y: canvasY});
    const outputPoint = {x: Math.max(0, Math.min(sourceImageWidth, (unprojected.x - previewMapping.offsetX) / previewMapping.scale)), y: Math.max(0, Math.min(sourceImageHeight, (unprojected.y - previewMapping.offsetY) / previewMapping.scale))};
    const sourcePoint = mapOutputPointToReshapeSource(outputPoint, retouchSettings.faces, edit.warpStrokes);
    return {x: Math.max(0, Math.min(sourceImageWidth, sourcePoint.x)), y: Math.max(0, Math.min(sourceImageHeight, sourcePoint.y))};
  }, [previewStretchEnabled, stretchWindow, cropPreview.height, cropPreview.width, edit.warpStrokes, geometry.mirrored, geometry.rotation, geometry.straighten, image, inversePreviewPerspectiveMatrix, previewCanvasHeight, previewCanvasWidth, previewMapping, retouchSettings.faces, sourceImageHeight, sourceImageWidth, straightenScale]);
  const healGesture = useMemo(() => {
    const cancelStrokeForPinch = (touchCount: number) => {
      healGestureMoved.current = true;
      strokeStart.current = null;
      draftBrushRef.current = cancelDraftBrushForTouches(draftBrushRef.current, touchCount);
      setDraftBrush(draftBrushRef.current);
      setBrushCursor(null);
      draftWarpRef.current = null;
      setDraftWarp(null);
      draftErasePointsRef.current = [];
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: event => {
        healGestureMoved.current = false;
        pinchStart.current.distance = 0;
        strokeStart.current = null;
        const pan = editPanRef.current;
        dragPanStart.current = pan;
        draftBrushRef.current = null; setDraftBrush(null); setBrushCursor(null); draftWarpRef.current = null; setDraftWarp(null); draftErasePointsRef.current = [];
        const touches = event.nativeEvent.touches;
        if (touches.length >= 2) {const dx = touches[0].pageX - touches[1].pageX; const dy = touches[0].pageY - touches[1].pageY; pinchStart.current = {distance: Math.hypot(dx, dy), scale: editZoomRef.current, centerX: (touches[0].pageX + touches[1].pageX) / 2, centerY: (touches[0].pageY + touches[1].pageY) / 2, panX: editPanRef.current.x, panY: editPanRef.current.y}; healGestureMoved.current = true; return;}
        if (!retouchActive) return;
        const point = screenToSource(event.nativeEvent.locationX, event.nativeEvent.locationY);
        strokeStart.current = point;
        setBrushCursor(point ? {x: event.nativeEvent.locationX, y: event.nativeEvent.locationY} : null);
        if (point && retouchTool === 'eraser') draftErasePointsRef.current = [point];
        const selectedBrush = brushTool(retouchTool);
        if (point && selectedBrush && image) {
          const stroke = {tool: selectedBrush, points: [point], radius: sourceImageWidth * manualBrushSize, strength: manualStrength};
          draftBrushRef.current = stroke;
          setDraftBrush(stroke);
        }
      },
      onPanResponderStart: event => {
        const touchCount = event.nativeEvent.touches.length;
        if (touchCount >= 2 && !healGestureMoved.current) cancelStrokeForPinch(touchCount);
      },
      onPanResponderMove: (event, gesture) => {
        const touches = event.nativeEvent.touches;
        if (touches.length >= 2) {
          if (!healGestureMoved.current) cancelStrokeForPinch(touches.length);
          const dx = touches[0].pageX - touches[1].pageX; const dy = touches[0].pageY - touches[1].pageY; const distance = Math.hypot(dx, dy); const centerX = (touches[0].pageX + touches[1].pageX) / 2; const centerY = (touches[0].pageY + touches[1].pageY) / 2; if (pinchStart.current.distance <= 0) pinchStart.current = {distance, scale: editZoomRef.current, centerX, centerY, panX: editPanRef.current.x, panY: editPanRef.current.y}; const nextZoom = zoomFromPinch(pinchStart.current.scale, pinchStart.current.distance, distance, maxEditZoom); setEditZoom(nextZoom); setEditPan(clampEditorPan(pinchStart.current.panX + centerX - pinchStart.current.centerX, pinchStart.current.panY + centerY - pinchStart.current.centerY, nextZoom, cropPreview.width, cropPreview.height, maxEditZoom)); healGestureMoved.current = true; return;}
        if (healGestureMoved.current) return;
        if (!retouchActive) {
          const start = dragPanStart.current;
          setEditPan(clampEditorPan(start.x + gesture.dx, start.y + gesture.dy, editZoomRef.current, cropPreview.width, cropPreview.height, maxEditZoom));
          return;
        }
        const point = screenToSource(event.nativeEvent.locationX, event.nativeEvent.locationY);
        setBrushCursor(point ? {x: event.nativeEvent.locationX, y: event.nativeEvent.locationY} : null);
        if (point && retouchTool === 'eraser') draftErasePointsRef.current = [...draftErasePointsRef.current, point];
        const selectedWarp = warpTool(retouchTool);
        if (selectedWarp && strokeStart.current && point && image && previewMapping) {
          const radius = Math.max(sourceImageWidth * manualBrushSize * 1.8, 36 / (previewMapping.scale * editZoomRef.current));
          const next = makeWarpStroke(selectedWarp, strokeStart.current, point, radius, manualStrength);
          draftWarpRef.current = next; setDraftWarp(next);
        }
        if (point && draftBrushRef.current) {
          const next = appendBrushPoint(draftBrushRef.current, point);
          draftBrushRef.current = next;
          setDraftBrush(next);
        }
      },
      onPanResponderRelease: event => {
        pinchStart.current.distance = 0;
        setDraftWarp(null); setBrushCursor(null);
        if (!retouchActive || healGestureMoved.current) {draftBrushRef.current = null; setDraftBrush(null); strokeStart.current = null; return;}
        const end = screenToSource(event.nativeEvent.locationX, event.nativeEvent.locationY);
        const selectedWarp = warpTool(retouchTool);
        if (strokeStart.current && selectedWarp && end && image && previewMapping) {
          const stroke = draftWarpRef.current ?? makeWarpStroke(selectedWarp, strokeStart.current, end, Math.max(sourceImageWidth * manualBrushSize * 1.8, 36 / (previewMapping.scale * editZoomRef.current)), manualStrength);
          if (selectedWarp === 'largeEyes' || selectedWarp === 'smallNose' || Math.hypot(stroke.dx, stroke.dy) > 0) commit({...edit, warpStrokes: [...edit.warpStrokes, stroke]});
        }
        else if (draftBrushRef.current) {
          commit({...edit, brushStrokes: commitDraftBrush(edit.brushStrokes, draftBrushRef.current)});
        }
        else if (retouchTool === 'eraser' && draftErasePointsRef.current.length && image) {
          const radius = sourceImageWidth * manualBrushSize;
          const manualEdits = {brushStrokes: edit.brushStrokes, healSpots: edit.healSpots, warpStrokes: edit.warpStrokes};
          const erased = eraseManualRetouch(manualEdits, draftErasePointsRef.current, radius);
          if (erased !== manualEdits) commit({...edit, ...erased});
        }
        else if (end && retouchTool === 'heal' && image) {
          if (pickingHealSource || !healSource) {
            const radius = sourceImageWidth * healBrushSize;
            setHealSource({x: Math.max(radius, Math.min(sourceImageWidth - radius, end.x)), y: Math.max(radius, Math.min(sourceImageHeight - radius, end.y))});
            setPickingHealSource(false);
          }
          else commit({...edit, healSpots: [...edit.healSpots, {...end, sourceX: healSource.x, sourceY: healSource.y, radius: sourceImageWidth * healBrushSize, strength: manualStrength}]});
        }
        draftBrushRef.current = null; setDraftBrush(null); draftErasePointsRef.current = []; strokeStart.current = null;
      },
      onPanResponderTerminate: () => {pinchStart.current.distance = 0; draftBrushRef.current = null; setDraftBrush(null); setBrushCursor(null); draftErasePointsRef.current = []; strokeStart.current = null; draftWarpRef.current = null; setDraftWarp(null);},
      onPanResponderTerminationRequest: () => false,
    });
  }, [maxEditZoom, commit, cropPreview.height, cropPreview.width, edit, healBrushSize, healSource, image, manualBrushSize, manualStrength, pickingHealSource, previewMapping, retouchActive, retouchTool, screenToSource, sourceImageHeight, sourceImageWidth]);
  const button = (label: string, onPress: () => void, selected = false, disabled = false, Icon?: LucideIcon) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}}
      disabled={disabled} onPress={() => {if (Icon) setEditorToolLabel(label); onPress();}} style={[styles.button, Icon && styles.iconButton, selected && styles.selected, disabled && styles.disabled]}>
      {Icon && <Icon size={20} strokeWidth={1.8} color={selected ? colors.primarySoft : colors.textSecondary} />}
      {!Icon && <Text style={styles.buttonText}>{label}</Text>}
    </Pressable>
  );
  const cropSlider = (key: 'cropZoom' | 'cropOffsetX' | 'cropOffsetY' | 'perspectiveVertical' | 'perspectiveHorizontal', label: string, value: number) => {
    const ratio = key === 'cropZoom' ? (value - 1) / 2 : (value + 1) / 2;
    const display = key === 'cropZoom' ? `${value.toFixed(2)}×` : `${Math.round(value * 100)}%`;
    const step = key === 'cropZoom' ? .1 : .05;
    return <View style={styles.cropSliderRow}><View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>{label}</Text><Text style={styles.sliderValue}>{display}</Text></View><View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{min: key === 'cropZoom' ? 100 : -100, max: key === 'cropZoom' ? 300 : 100, now: Math.round(value * 100)}} accessibilityActions={[{name: 'increment', label: '增加'}, {name: 'decrement', label: '減少'}]} onAccessibilityAction={event => commit({...edit, geometry: {...geometry, [key]: key === 'cropZoom' ? Math.max(1, Math.min(3, value + (event.nativeEvent.actionName === 'increment' ? step : -step))) : Math.max(-1, Math.min(1, value + (event.nativeEvent.actionName === 'increment' ? step : -step)))}})} onLayout={event => setCropBarWidths(current => ({...current, [key]: Math.max(1, event.nativeEvent.layout.width)}))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => beginCropDrag(key, event.nativeEvent.locationX)} onResponderMove={event => updateCropFromPosition(key, event.nativeEvent.locationX)} style={styles.adjustmentSlider}><View pointerEvents="none" style={styles.adjustmentTrack} /><View pointerEvents="none" style={[styles.strengthFill, {width: `${ratio * 100}%`}]} /><View pointerEvents="none" style={[styles.adjustmentThumb, {left: `${ratio * 100}%`}]} /></View></View>;
  };
  const editorTab = (label: string, Icon: LucideIcon, onPress: () => void, selected: boolean, sectionTab = false) => (
    <Pressable accessibilityRole={sectionTab ? 'tab' : 'button'} accessibilityLabel={label} accessibilityState={{selected}}
      onPress={() => {
        setEditorToolLabel('');
        onPress();
      }} style={({pressed}) => [styles.editorTab, selected && styles.activeTab, pressed && styles.toolPressed]}>
      <Icon size={20} color={selected ? colors.primarySoft : colors.textSecondary} strokeWidth={1.8} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}
        style={[styles.editorTabLabel, selected && styles.editorTabLabelActive]}>{label}</Text>
      {selected && <View style={styles.editorIndicator} />}
    </Pressable>
  );
  const retouchToolButton = (tool: RetouchTool, Icon: LucideIcon, label: string, hint: string, enabled = Boolean(image)) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{selected: retouchTool === tool, disabled: !enabled}}
      accessibilityHint={hint}
      disabled={!enabled}
      onPress={() => {setRetouchTool(tool); setEditorToolLabel('');}}
      style={[styles.retouchToolCard, retouchTool === tool && styles.retouchToolCardActive, !enabled && styles.disabled]}>
      <Icon size={20} strokeWidth={1.8} color={retouchTool === tool ? colors.primarySoft : colors.textSecondary} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.editorTabLabel, retouchTool === tool && styles.editorTabLabelActive]}>{label}</Text>
    </Pressable>
  );
  const activeManualCount = brushTool(retouchTool) ? edit.brushStrokes.filter(stroke => stroke.tool === brushTool(retouchTool)).length : warpTool(retouchTool) ? edit.warpStrokes.filter(stroke => stroke.tool === warpTool(retouchTool)).length : edit.healSpots.length;
  const clearActiveTool = () => {const brush = brushTool(retouchTool); const warp = warpTool(retouchTool); commit({...edit, brushStrokes: brush ? edit.brushStrokes.filter(stroke => stroke.tool !== brush) : edit.brushStrokes, warpStrokes: warp ? edit.warpStrokes.filter(stroke => stroke.tool !== warp) : edit.warpStrokes, healSpots: retouchTool === 'heal' ? [] : edit.healSpots});};
  const updateManualStrength = (locationX: number) => setManualStrength(Math.max(.1, Math.min(1, locationX / manualBarWidth)));
  const activeBrushSize = retouchTool === 'heal' ? healBrushSize : manualBrushSize;
  const updateBrushSize = (locationX: number) => {
    const nextSize = .012 + Math.max(0, Math.min(1, locationX / brushSizeBarWidth)) * .063;
    if (retouchTool === 'heal') setHealBrushSize(nextSize);
    else setManualBrushSize(nextSize);
  };
  const brushSizePercent = (activeBrushSize - .012) / .063;
  const cursorColor = retouchTool === 'eraser' ? colors.danger : retouchTool === 'heal' ? '#7ED9D1' : '#FFF0CF';
  const brushWidth = sourceImageWidth * activeBrushSize * (previewMapping?.scale ?? 0) * editZoom;
  const cursorRadius = (warpTool(retouchTool) ? Math.max(36, brushWidth * 1.8) : brushWidth) * straightenScale;
  const showCursor = retouchActive && !comparing && !!image && cursorRadius > 0;
  useEffect(() => {
    setSizingBrush(false);
    setBrushCursor(null);
  }, [retouchActive, retouchSettingsOpen, retouchTool, cropPreview.width, cropPreview.height]);
  const brushSizePixels = image ? Math.round(sourceImageWidth * activeBrushSize) : 0;
  const manualToolPanel = <View style={styles.healPanel}>
    <View style={styles.sliderLabelRow}>
      <Text style={styles.sliderLabel}>{retouchTool === 'slimFace' ? '從臉頰邊緣往內推，直接收窄輪廓' : retouchTool === 'chin' ? '從下巴位置向下或向內推拉' : retouchTool === 'largeEyes' ? '點按眼睛中心，直接放大局部' : retouchTool === 'smallNose' ? '點按鼻翼，直接縮小局部' : retouchTool === 'heal' ? pickingHealSource || !healSource ? '先點乾淨皮膚取樣' : '再點瑕疵修復；可重選取樣點' : '單指塗抹效果，雙指縮放移動'}</Text>
    </View>
    {retouchTool === 'heal' && <View style={styles.healActions}>{button('重新取樣', () => setPickingHealSource(true), pickingHealSource)}<Text style={styles.sliderLabel}>{healSource && !pickingHealSource ? '已選取乾淨皮膚' : '尚未選取來源'}</Text></View>}
    {warpTool(retouchTool) && edit.warpStrokes.length >= MAX_MANUAL_WARPS && <Text style={styles.retouchHint}>已自動分批合成 {Math.ceil(edit.warpStrokes.length / MAX_MANUAL_WARPS)} 層，仍可繼續推拉與復原。</Text>}
    <View style={styles.healActions}>{button('小筆刷', () => {setManualBrushSize(.02); setHealBrushSize(.018);}, manualBrushSize === .02)}{button('中筆刷', () => {setManualBrushSize(.035); setHealBrushSize(.028);}, manualBrushSize === .035)}{button('大筆刷', () => {setManualBrushSize(.055); setHealBrushSize(.042);}, manualBrushSize === .055)}{button(`清除 ${activeManualCount}`, clearActiveTool, false, !activeManualCount)}</View>
    <View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>筆刷大小</Text><Text style={styles.sliderValue}>{brushSizePixels} px</Text></View>
    <View accessibilityRole="adjustable" accessibilityLabel="筆刷大小" accessibilityValue={{min: 1, max: image ? Math.round(sourceImageWidth * .075) : 100, now: brushSizePixels, text: `${brushSizePixels} px`}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => {const next = Math.max(.012, Math.min(.075, activeBrushSize + (event.nativeEvent.actionName === 'increment' ? .005 : -.005))); if (retouchTool === 'heal') setHealBrushSize(next); else setManualBrushSize(next);}} onLayout={event => setBrushSizeBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => {setSizingBrush(true); updateBrushSize(event.nativeEvent.locationX);}}
        onResponderRelease={() => setSizingBrush(false)} onResponderTerminate={() => setSizingBrush(false)} onResponderMove={event => updateBrushSize(event.nativeEvent.locationX)} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${Math.max(0, Math.min(1, brushSizePercent)) * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${Math.max(0, Math.min(1, brushSizePercent)) * 100}%`}]} /></View>
    <View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>效果強度</Text><Text style={styles.sliderValue}>{Math.round(manualStrength * 100)}%</Text></View>
    <View accessibilityRole="adjustable" accessibilityLabel="筆刷強度" accessibilityValue={{min: 10, max: 100, now: Math.round(manualStrength * 100)}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => setManualStrength(value => Math.max(.1, Math.min(1, value + (event.nativeEvent.actionName === 'increment' ? .1 : -.1))))} onLayout={event => setManualBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => updateManualStrength(event.nativeEvent.locationX)} onResponderMove={event => updateManualStrength(event.nativeEvent.locationX)} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${manualStrength * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${manualStrength * 100}%`}]} /></View>
  </View>;

  const canAnalyzeFaces = !!image && sourceImageWidth > 0 && sourceImageHeight > 0;
  useEffect(() => {
    if (!canAnalyzeFaces) return;
    let active = true;
    setFaceAnalysis('detecting');
    void detectFaces(`file://${path}`).then(result => {
      if (!active) return;
      const scaleX = result.width > 0 ? sourceImageWidth / result.width : 1;
      const scaleY = result.height > 0 ? sourceImageHeight / result.height : 1;
      const scalePoint = (point: {x: number; y: number}) => ({
        x: point.x * scaleX,
        y: point.y * scaleY,
      });
      const scaleBounds = (bounds: {x: number; y: number; width: number; height: number}) => ({
        x: bounds.x * scaleX,
        y: bounds.y * scaleY,
        width: bounds.width * scaleX,
        height: bounds.height * scaleY,
      });
      setRetouchFaces(result.faces.map(face => ({
        bounds: scaleBounds(face.bounds),
        yawAngle: face.yawAngle,
        eyes: [face.landmarks?.LEFT_EYE, face.landmarks?.RIGHT_EYE]
          .filter((point): point is {x: number; y: number} => Boolean(point))
          .map(scalePoint),
        contours: Object.fromEntries(
          Object.entries(face.contours ?? {}).map(([name, points]) => [
            name,
            points.map(scalePoint),
          ]),
        ),
      })));
      setSelectedFaceIndex(0);
      setFaceAnalysis(result.faces.length ? 'ready' : 'empty');
    }).catch(() => {
      if (!active) return;
      setRetouchFaces([]);
      setFaceAnalysis('error');
    });
    return () => {active = false;};
  }, [canAnalyzeFaces, path, sourceImageWidth, sourceImageHeight]);

  return <View style={[styles.container, {paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right}]}>
    <Modal visible={saving || sharing} transparent animationType="fade" onRequestClose={onCancelExport}><View style={styles.exportBackdrop}><View accessibilityViewIsModal accessibilityLiveRegion="polite" style={styles.exportCard}><ActivityIndicator size="large" color={colors.primary} /><Text accessibilityRole="header" style={styles.exportTitle}>{sharing ? '正在準備分享' : '正在輸出照片'}</Text><Text accessibilityLabel={`輸出進度 ${Math.round(exportProgress * 100)}%`} style={styles.exportProgress}>{Math.round(exportProgress * 100)}%</Text><View accessibilityRole="progressbar" accessibilityValue={{min: 0, max: 100, now: Math.round(exportProgress * 100)}} style={styles.exportTrack}><View style={[styles.exportFill, {width: `${exportProgress * 100}%`}]} /></View><Pressable accessibilityRole="button" accessibilityLabel="取消輸出" onPress={onCancelExport} style={styles.exportCancel}><Text style={styles.buttonText}>取消輸出</Text></Pressable></View></View></Modal>
    <EditorHeader trialPanel={trialPanel} backLabel="返回相機" saveLabel={saveLabel} saving={saving} sharing={sharing}
      disabled={!image || !!colorDraft || !!stretchDraft} onBack={requestCancel}
      onShare={() => {void submitExport('share');}} onSave={() => {void submitExport('save');}} />
    <Modal visible={showMore || showExportSettings} transparent animationType="fade" onRequestClose={showExportSettings ? () => setShowExportSettings(false) : closeMore}>
      <View style={[styles.modalBackdrop, {paddingBottom: insets.bottom + 16}]}>
        <Pressable accessible={false} onPress={showExportSettings ? () => setShowExportSettings(false) : closeMore} style={StyleSheet.absoluteFill} />
        {showExportSettings ? (
        <View accessibilityViewIsModal style={[styles.moreMenu, {maxHeight: '85%'}]}>
          <Text accessibilityRole="header" style={styles.moreMenuTitle}>輸出設定</Text>
          <ScrollView contentContainerStyle={{gap: 8}} keyboardShouldPersistTaps="handled">
      <Text style={styles.cropGroupLabel}>輸出品質</Text>
      {([85, 95, 100] as ExportOptions['quality'][]).map(quality => <View key={quality}>{button(quality === 85 ? '省空間' : quality === 95 ? '高品質' : '最高品質', () => setExportQuality(quality), exportQuality === quality)}</View>)}
      <Text style={styles.cropGroupLabel}>輸出尺寸</Text>
      {([2048, 4096, null] as ExportOptions['maxDimension'][]).map(dimension => <View key={dimension ?? 'original'}>{button(dimension ? `長邊 ${dimension}px` : '原始尺寸', () => setExportMaxDimension(dimension), exportMaxDimension === dimension)}</View>)}
      <Text style={styles.cropGroupLabel}>儲存位置</Text>
      <View accessibilityRole="text" accessibilityLabel={saveLabel === '另存副本' ? '另存副本，保留原始照片' : '儲存到 BFCam 相簿'} style={[styles.metadataToggle, styles.metadataToggleActive]}><View><Text style={styles.metadataTitle}>{saveLabel === '另存副本' ? '另存副本' : 'BFCam 相簿'}</Text><Text style={styles.metadataDescription}>{saveLabel === '另存副本' ? '保留相簿中的原始照片，不會覆蓋' : '建立一張新的完成照片'}</Text></View><Text style={styles.metadataState}>安全儲存</Text></View>
      <Text style={styles.cropGroupLabel}>照片資訊</Text>
      <Pressable accessibilityRole="switch" accessibilityLabel="保留拍攝資訊" accessibilityHint="保留相機型號、拍攝時間與曝光參數" accessibilityState={{checked: preserveMetadata}} onPress={() => {setPreserveMetadata(value => !value); if (preserveMetadata) setIncludeLocation(false);}} style={[styles.metadataToggle, preserveMetadata && styles.metadataToggleActive]}><View><Text style={styles.metadataTitle}>保留拍攝資訊</Text><Text style={styles.metadataDescription}>相機型號、拍攝時間與曝光參數</Text></View><Text style={styles.metadataState}>{preserveMetadata ? '保留' : '移除'}</Text></Pressable>{preserveMetadata ? <Pressable accessibilityRole="switch" accessibilityLabel="包含拍攝位置" accessibilityHint="開啟後分享照片可能暴露 GPS 位置" accessibilityState={{checked: includeLocation}} onPress={() => setIncludeLocation(value => !value)} style={[styles.metadataToggle, includeLocation && styles.metadataToggleWarning]}><View><Text style={styles.metadataTitle}>包含拍攝位置</Text><Text style={styles.metadataDescription}>分享照片時可能暴露 GPS 位置</Text></View><Text style={styles.metadataState}>{includeLocation ? '包含' : '移除'}</Text></Pressable> : null}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={() => setShowExportSettings(false)} style={styles.moreMenuCancel}>
            <Text style={styles.buttonText}>完成</Text>
          </Pressable>
        </View>
        ) : (
        <View accessibilityViewIsModal style={styles.moreMenu}>
          <Text accessibilityRole="header" style={styles.moreMenuTitle}>{confirmingReset ? '重設所有編輯？' : '更多操作'}</Text>
          {!confirmingReset && <Pressable accessibilityRole="button" style={styles.moreMenuCancel} onPress={() => {
            closeMore();
            setShowExportSettings(true);
          }}><Text style={styles.buttonText}>輸出設定</Text></Pressable>}
          {confirmingReset && <Text style={styles.buttonText}>濾鏡、修容、調整與裁切都會回到初始狀態。</Text>}
          <Pressable accessibilityRole="button" style={styles.moreMenuDanger} onPress={() => {
            if (!confirmingReset) {
              setConfirmingReset(true);
              return;
            }
            commit(initialState);
            closeMore();
          }}>
            <Text style={styles.moreMenuDangerText}>{confirmingReset ? '重設' : '重設所有編輯'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={closeMore} style={styles.moreMenuCancel}>
            <Text style={styles.buttonText}>取消</Text>
          </Pressable>
        </View>
        )}
      </View>
    </Modal>
    <View style={[styles.preview, {minHeight: previewMinimum}]} onLayout={event => setPreviewHeight(event.nativeEvent.layout.height)}>
    <View style={[styles.cropPreview, {width: cropPreview.width, height: cropPreview.height}]}>
    <Canvas ref={photoCanvas} style={StyleSheet.absoluteFill}>
      {/* Apply the image filter in device pixels while keeping photo geometry in layout points. */}
      <FilmLayer film={comparing ? undefined : film} width={cropPreview.width * editZoom} height={stretchHeight}
        x={(cropPreview.width * (1 - editZoom)) / 2 + editPan.x} y={stretchTop}>
      <Group transform={stretchLayer ? [{scale: 1 / previewPixelRatio}] : undefined}>
      <Group layer={stretchLayer}>
      <Group transform={stretchLayer ? [{scale: previewPixelRatio}] : undefined}>
      <Group transform={previewPlacement}>
        <Group origin={previewOrigin} transform={previewTransform}>
      <Group matrix={previewPerspectiveMatrix}>
      <ReshapeLayerStack screenScale={editZoom * straightenScale * PixelRatio.get()} uniforms={comparing ? [] : previewReshapeUniforms}>
      {image && <SkiaImage image={image} {...previewImageRect} fit="fill">
        <ColorMatrix matrix={comparing ? identity : matrix} />
      </SkiaImage>}
      {image && !comparing && previewFaceEffects.map((effect, faceIndex) => <React.Fragment key={`face-effect-${faceIndex}`}>
        {(effect.values.smoothing > 0 || effect.values.whitening > 0 || effect.values.rosy > 0) && <Group clip={effect.clip}>
          <Mask mask={effect.feather ? <Path path={effect.feather.inset} color="white"><BlurMask blur={effect.feather.sigma} /></Path> : <Rect x={0} y={0} width={previewCanvasWidth} height={previewCanvasHeight} color="white" />}>
            {effect.values.smoothing > 0 && skinSmoothingEffect && <Group><Rect {...previewImageRect}><Shader source={skinSmoothingEffect} uniforms={skinSmoothingUniforms(...automaticSmoothingParameters(smoothingBlurRadius(sourceImageWidth, effect.values.smoothing) * previewMapping!.scale, effect.values.smoothing))}><ImageShader image={image} {...previewImageRect} fit="fill" tx="clamp" ty="clamp" sampling={{filter: FilterMode.Linear, mipmap: MipmapMode.None}} /></Shader><ColorMatrix matrix={matrix} /></Rect></Group>}
            {effect.values.whitening > 0 && <Group opacity={Math.min(.65, effect.values.whitening * .65)}><SkiaImage image={image} {...previewImageRect} fit="fill"><ColorMatrix matrix={effect.whiteningMatrix} /></SkiaImage></Group>}
            {effect.values.rosy > 0 && <Group opacity={Math.min(.62, effect.values.rosy * .62)}><SkiaImage image={image} {...previewImageRect} fit="fill"><ColorMatrix matrix={effect.rosyMatrix} /></SkiaImage></Group>}
          </Mask>
        </Group>}
        {effect.values.darkCircle > 0 && effect.underEyes.map(({clip, opacity}, index) => <Group key={`dark-${index}`} clip={clip} opacity={opacity}><SkiaImage image={image} {...previewImageRect} fit="fill"><ColorMatrix matrix={effect.darkCircleMatrix} /></SkiaImage></Group>)}
        {effect.eyeHighlight && <Group clip={effect.eyeHighlight} opacity={Math.min(.7, effect.values.brightEyes * .7)}><SkiaImage image={image} {...previewImageRect} fit="fill"><ColorMatrix matrix={effect.brightEyesMatrix} /></SkiaImage></Group>}
        {effect.toothHighlight && <Group clip={effect.toothHighlight} opacity={Math.min(.55, effect.values.teethWhitening * .55)}><SkiaImage image={image} {...previewImageRect} fit="fill"><ColorMatrix matrix={effect.teethMatrix} /></SkiaImage></Group>}
      </React.Fragment>)}
      {image && !comparing && previewBrushStrokes.map(({stroke, paths, matrix: strokeMatrix}, index) => paths.map((strokePath, layerIndex) => stroke.tool === 'smoothing' && skinSmoothingEffect ? <Group key={`brush-${index}-${layerIndex}`} clip={strokePath} opacity={featherLayerOpacity(BRUSH_FEATHER_LAYERS[layerIndex].opacity, layerIndex, BRUSH_FEATHER_LAYERS.length, edit.feather)}><Rect {...previewImageRect}><Shader source={skinSmoothingEffect} uniforms={skinSmoothingUniforms(smoothingBlurRadius(sourceImageWidth, stroke.strength) * previewMapping!.scale, stroke.strength)}><ImageShader image={image} {...previewImageRect} fit="fill" tx="clamp" ty="clamp" sampling={{filter: FilterMode.Linear, mipmap: MipmapMode.None}} /></Shader><ColorMatrix matrix={matrix} /></Rect></Group> : <Group key={`brush-${index}-${layerIndex}`} clip={strokePath} opacity={Math.min(.78, stroke.strength * .78) * featherLayerOpacity(BRUSH_FEATHER_LAYERS[layerIndex].opacity, layerIndex, BRUSH_FEATHER_LAYERS.length, edit.feather)}><SkiaImage image={image} {...previewImageRect} fit="fill"><ColorMatrix matrix={strokeMatrix} /></SkiaImage></Group>))}
      {image && !comparing && healSpotClips.map(({clips, layers}, index) => {const spot = edit.healSpots[index]; const scale = previewMapping?.scale ?? 1; return clips.map((clip, layerIndex) => <Group key={`heal-${index}-${layerIndex}`} clip={clip} opacity={layers[layerIndex].opacity}><SkiaImage image={image} x={previewImageRect.x + (spot.x - spot.sourceX) * scale} y={previewImageRect.y + (spot.y - spot.sourceY) * scale} width={previewImageRect.width} height={previewImageRect.height} fit="fill"><ColorMatrix matrix={matrix} /></SkiaImage></Group>);})}
      {retouchActive && retouchTool === 'heal' && healSourcePreview && !comparing && <>
        <Circle cx={healSourcePreview.sourceX} cy={healSourcePreview.sourceY} r={6 / (editZoom * straightenScale)} style="stroke" strokeWidth={1.5 / (editZoom * straightenScale)} color="#D7B978" />
        {editZoom <= 2 && <>
          <Group clip={Skia.RRectXY(Skia.XYWHRect(healSourcePreview.centerX - healSourcePreview.radius, healSourcePreview.centerY - healSourcePreview.radius, healSourcePreview.radius * 2, healSourcePreview.radius * 2), healSourcePreview.radius, healSourcePreview.radius)}>
            <SkiaImage image={image!} x={healSourcePreview.imageX} y={healSourcePreview.imageY} width={healSourcePreview.imageWidth} height={healSourcePreview.imageHeight} fit="fill" />
          </Group>
          <Circle cx={healSourcePreview.centerX} cy={healSourcePreview.centerY} r={healSourcePreview.radius} style="stroke" strokeWidth={2} color="#62D7E8" />
          <Line p1={{x: healSourcePreview.centerX - 6, y: healSourcePreview.centerY}} p2={{x: healSourcePreview.centerX + 6, y: healSourcePreview.centerY}} strokeWidth={1} color="#FFF" />
          <Line p1={{x: healSourcePreview.centerX, y: healSourcePreview.centerY - 6}} p2={{x: healSourcePreview.centerX, y: healSourcePreview.centerY + 6}} strokeWidth={1} color="#FFF" />
        </>}
      </>}
      </ReshapeLayerStack>
      {retouchActive && previewDraftWarp && <>
        <Circle cx={previewDraftWarp.x} cy={previewDraftWarp.y} r={previewDraftWarp.radius} style="stroke" strokeWidth={1.5} color="rgba(255,240,207,.75)" />
        <Line p1={{x: previewDraftWarp.x, y: previewDraftWarp.y}} p2={{x: previewDraftWarp.endX, y: previewDraftWarp.endY}} strokeWidth={2.5} color="#D7B978" />
        <Circle cx={previewDraftWarp.endX} cy={previewDraftWarp.endY} r={4} color="#FFF0CF" />
      </>}
      {retouchActive && !comparing && editZoom !== pixelZoom && previewFaceEffects[selectedFaceIndex] && <RoundedRect x={previewFaceEffects[selectedFaceIndex].mappedBounds.x} y={previewFaceEffects[selectedFaceIndex].mappedBounds.y} width={previewFaceEffects[selectedFaceIndex].mappedBounds.width} height={previewFaceEffects[selectedFaceIndex].mappedBounds.height} r={16} style="stroke" strokeWidth={1.5} color="rgba(215,185,120,.85)" />}
      </Group>
        </Group>
      </Group>
      </Group>
      </Group>
      </Group>
      </FilmLayer>
      {image && splitCompare && !comparing && <>
        <Group clip={Skia.XYWHRect(0, 0, splitViewportX, cropPreview.height)}>
          <Group transform={previewPlacement}>
            <Group origin={previewOrigin} transform={previewTransform}>
              <Group matrix={previewPerspectiveMatrix}>
                <SkiaImage image={image} {...previewImageRect} fit="fill"><ColorMatrix matrix={identity} /></SkiaImage>
              </Group>
            </Group>
          </Group>
        </Group>
        <Line p1={{x: splitViewportX, y: 0}} p2={{x: splitViewportX, y: cropPreview.height}} strokeWidth={2} color="#FFF0CF" />
      </>}
      {toolsExpanded && section === 'crop' && <>
        <Line p1={{x: cropPreview.width / 3, y: 0}} p2={{x: cropPreview.width / 3, y: cropPreview.height}} strokeWidth={1} color="rgba(255,255,255,.48)" />
        <Line p1={{x: cropPreview.width * 2 / 3, y: 0}} p2={{x: cropPreview.width * 2 / 3, y: cropPreview.height}} strokeWidth={1} color="rgba(255,255,255,.48)" />
        <Line p1={{x: 0, y: cropPreview.height / 3}} p2={{x: cropPreview.width, y: cropPreview.height / 3}} strokeWidth={1} color="rgba(255,255,255,.48)" />
        <Line p1={{x: 0, y: cropPreview.height * 2 / 3}} p2={{x: cropPreview.width, y: cropPreview.height * 2 / 3}} strokeWidth={1} color="rgba(255,255,255,.48)" />
      </>}
    </Canvas>
    {showCursor && (brushCursor || sizingBrush) && <BrushRing
      point={brushCursor ?? {x: cropPreview.width / 2, y: cropPreview.height / 2}}
      radius={cursorRadius} color={cursorColor} />}
    {stretchToolOpen && image && <VerticalStretchGuides value={verticalStretch} edges={stretchWindow} height={cropPreview.height}
      onPreview={setStretchDraft} onCommit={commitStretch} />}
    {toolsExpanded && section === 'crop' && <View accessibilityRole="adjustable" accessibilityLabel="裁切取景，單指拖曳位置，雙指縮放" style={styles.cropGestureOverlay} {...cropGesture.panHandlers}><View style={[styles.cropCorner, styles.cropCornerTopLeft]} /><View style={[styles.cropCorner, styles.cropCornerTopRight]} /><View style={[styles.cropCorner, styles.cropCornerBottomLeft]} /><View style={[styles.cropCorner, styles.cropCornerBottomRight]} /><View pointerEvents="none" style={styles.cropGestureHint}><Text style={styles.cropGestureHintText}>拖曳移動 · 雙指縮放</Text></View></View>}
    {!stretchToolOpen && (!toolsExpanded || section !== 'crop') && <View accessibilityRole="adjustable" accessibilityLabel={retouchActive ? '手動修容畫布，單指使用工具，雙指縮放與移動' : '雙指縮放與移動'} accessibilityValue={{min: 100, max: Math.round(maxEditZoom * 100), now: Math.round(editZoom * 100), text: `${editZoom.toFixed(1)} 倍`}} accessibilityActions={[{name: 'increment', label: '放大'}, {name: 'decrement', label: '縮小'}]} onAccessibilityAction={event => setEditZoom(current => clampEditorZoom(current + (event.nativeEvent.actionName === 'increment' ? .5 : -.5), maxEditZoom))} style={StyleSheet.absoluteFill} {...healGesture.panHandlers} />}
    </View>
    {showCursor && brushCursor && <RetouchLoupe canvas={photoCanvas} point={brushCursor}
      photo={cropPreview} viewport={{width: viewportWidth, height: previewHeight}}
      radius={cursorRadius} color={cursorColor} />}
    </View>
    {(!retouchActive || splitCompare) && <CompareRow name={filters[filterIndex].name} strength={previewStrength}
      enabled={splitCompare} position={splitPosition} onToggle={() => setSplitCompare(value => !value)}
      onPosition={setSplitPosition} />}
    <View style={styles.compareRow}>
      <View style={styles.headerHistory}>
        <Pressable accessibilityRole="button" accessibilityLabel="復原" accessibilityState={{disabled: !undoStack.length || !!colorDraft}} disabled={!undoStack.length || !!colorDraft} onPress={() => {undo(); setEditorToolLabel('復原');}} style={[styles.headerIcon, !undoStack.length && styles.disabled]}>
          <Undo2 size={18} color={colors.text} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="重做" accessibilityState={{disabled: !redoStack.length || !!colorDraft}} disabled={!redoStack.length || !!colorDraft} onPress={() => {redo(); setEditorToolLabel('重做');}} style={[styles.headerIcon, !redoStack.length && styles.disabled]}>
          <Redo2 size={18} color={colors.text} />
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onAccessibilityTap={() => setComparing(value => !value)} onPressIn={() => setComparing(true)} onPressOut={() => setComparing(false)} style={styles.compare}><Text numberOfLines={1} adjustsFontSizeToFit style={styles.buttonText}>按住比較原圖</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="更多編輯操作" onPress={() => {setShowMore(true); setEditorToolLabel('更多編輯操作');}} style={styles.headerIcon}>
        <Ellipsis size={19} color={colors.text} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={toolsExpanded ? '收合工具面板' : '展開工具面板'}
        accessibilityState={{expanded: toolsExpanded}} style={styles.toolsToggle}
        onPress={() => {setEditorToolLabel(''); setToolsExpanded(value => !value);}}>
        {toolsExpanded ? <ChevronDown size={20} color={colors.text} /> : <ChevronUp size={20} color={colors.text} />}
      </Pressable>
    </View>
    {toolsExpanded && <ScrollView key={section} style={styles.toolPanel}
      keyboardShouldPersistTaps="handled" nestedScrollEnabled>
    {section === 'filters' ? <View>
      <View style={styles.filterHeader}>
        <ScrollView horizontal style={styles.filterCategoryScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>{categories.map(item => <Pressable key={item} accessibilityRole="tab" accessibilityState={{selected: category === item}} onPress={() => setCategory(item)} style={[styles.category, category === item && styles.selected]}><Text style={styles.buttonText}>{item}</Text></Pressable>)}</ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="濾鏡強度"
          accessibilityState={{expanded: filterStrengthOpen, disabled: filterIndex === 0}}
          disabled={filterIndex === 0}
          onPress={() => {
            setFilterStrengthOpen(value => !value);
            setEditorToolLabel('');
          }}
          style={[styles.filterStrengthButton, filterStrengthOpen && filterIndex !== 0 && styles.selected, filterIndex === 0 && styles.disabled]}>
          <SlidersHorizontal size={16} color={colors.text} />
        </Pressable>
      </View>
      <FlatList horizontal style={styles.toolScroll} contentContainerStyle={styles.filters}
        initialNumToRender={6} maxToRenderPerBatch={4} windowSize={5}
        data={visibleFilters} keyExtractor={filter => filter.name}
        renderItem={({item: filter}) => {
          const index = filters.indexOf(filter);
          const favorite = favoriteFilterNames.includes(filter.name);
          const amount = index === filterIndex ? previewStrength : previewStrength || 1;
          const thumbnailFilm = selectFilm(filter.name, amount);
          return <Pressable accessibilityRole="button" accessibilityLabel={`${filter.name}${favorite ? '，已收藏' : ''}`}
            accessibilityHint="長按切換收藏" accessibilityState={{selected: filterIndex === index}}
            onPress={() => selectFilter(index)} onLongPress={() => toggleFavoriteFilter(filter.name)}
            style={[styles.filterCard, filterIndex === index && styles.selected]}>
            <Text style={styles.filterFavorite}>{favorite ? '★' : '☆'}</Text>
            <View style={styles.filterSwatch}>
              {image ? <Canvas style={StyleSheet.absoluteFill}>
                <FilmLayer film={thumbnailFilm} width={50} height={36}>
                <SkiaImage image={image} x={0} y={0} width={50} height={36} fit="cover">
                  <ColorMatrix matrix={filterMatrix(thumbnailFilm ? 0 : index, amount)} />
                </SkiaImage>
                </FilmLayer>
              </Canvas> : <Text style={styles.filterPlaceholder}>{filter.name.slice(0, 1)}</Text>}
            </View>
            <Text style={styles.buttonText}>{filter.name}</Text>
          </Pressable>;
        }} />
      {filterStrengthOpen && filterIndex !== 0 && <View style={styles.strengthControl}>
        <Text style={styles.adjustValue}>濾鏡強度 {Math.round(previewStrength * 100)}%</Text>
        <ColorSlider label="濾鏡強度" value={previewStrength}
          onPreview={value => setColorDraft(value === null ? null : {target: 'strength', value})}
          onCommit={value => {if (value !== strength) commit({...edit, strength: value});}} />
      </View>}
    </View> : section === 'retouch' ? <View style={styles.retouchTools}>
      <View style={styles.retouchToolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="修容設定"
          accessibilityState={{expanded: retouchSettingsOpen}}
          onPress={() => {
            setRetouchSettingsOpen(value => !value);
            setEditorToolLabel('');
          }}
          style={[styles.retouchToolCard, styles.retouchSettingsButton, retouchSettingsOpen && styles.retouchToolCardActive]}>
          {retouchSettingsOpen ? <ChevronDown size={20} color={colors.primarySoft} /> : <SlidersHorizontal size={20} color={colors.text} />}
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.editorTabLabel, retouchSettingsOpen && styles.editorTabLabelActive]}>修容設定</Text>
        </Pressable>
        <EditorToolRail minimumWidth={60} style={styles.retouchToolScroll}>
          <Pressable accessibilityRole="switch" accessibilityLabel={`一鍵美顏${beautyScope === 'all' ? '所有人臉' : '目前人臉'}`} accessibilityState={{checked: edit.oneTapEnabled, disabled: faceAnalysis !== 'ready' && !edit.oneTapEnabled}} disabled={faceAnalysis !== 'ready' && !edit.oneTapEnabled} onPress={() => {setEditorToolLabel(''); applyOneTapBeauty();}}
            style={[styles.retouchToolCard, edit.oneTapEnabled && styles.retouchToolCardActive,
              faceAnalysis !== 'ready' && !edit.oneTapEnabled && styles.disabled]}>
            <Sparkles size={20} strokeWidth={1.8} color={edit.oneTapEnabled ? colors.primarySoft : colors.textSecondary} />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.editorTabLabel, edit.oneTapEnabled && styles.editorTabLabelActive]}>一鍵美顏</Text>
          </Pressable>
          {retouchToolButton('smooth', ScanFace, '磨皮', '手動畫膚質')}
          {retouchToolButton('whiten', Sun, '美白', '手動提亮')}
          {retouchToolButton('rosy', Heart, '粉嫩', '手動畫紅潤')}
          {retouchToolButton('brightEyes', Eye, '亮眼', '手動畫眼神')}
          {retouchToolButton('teeth', Smile, '白牙', '手動畫笑容')}
          {retouchToolButton('darkCircle', SunMoon, '黑眼圈', '手動畫淡化')}
          {retouchToolButton('slimFace', Minimize2, '瘦臉', '手指推拉', Boolean(image && faceReshapeEffect))}
          {retouchToolButton('chin', MoveDown, '下巴', '手指推拉', Boolean(image && faceReshapeEffect))}
          {retouchToolButton('largeEyes', Focus, '大眼', '點按局部放大', Boolean(image && faceReshapeEffect))}
          {retouchToolButton('smallNose', ScanLine, '縮鼻', '點按局部縮小', Boolean(image && faceReshapeEffect))}
          {retouchToolButton('heal', Bandage, '修復筆', '取樣後點按祛痘')}
          {retouchToolButton('eraser', Eraser, '局部橡皮擦', '擦除指定範圍效果')}
        </EditorToolRail>
      </View>
      {retouchTool === 'heal' && !retouchSettingsOpen && (
        <Pressable accessibilityRole="button" onPress={() => setPickingHealSource(true)} style={styles.healShortcut}>
          <Text style={styles.retouchToolName}>{!healSource || pickingHealSource ? '先點乾淨皮膚取樣' : '重新取樣'}</Text>
        </Pressable>
      )}
      {retouchSettingsOpen && <View style={styles.retouchToolsContent}>
        {manualToolPanel}
        {retouchFaces.length > 1 && <View style={styles.beautyScopeRow}><Text style={styles.sliderLabel}>美顏範圍</Text><View style={styles.healActions}>{button('全部人臉', () => changeBeautyScope('all'), beautyScope === 'all')}{button(`目前：臉 ${selectedFaceIndex + 1}`, () => changeBeautyScope('selected'), beautyScope === 'selected')}</View></View>}
        <View style={styles.retouchSlider}><View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>自然程度</Text><Text style={styles.sliderValue}>{Math.round(edit.beautyIntensity * 100)}%</Text></View><View accessibilityRole="adjustable" accessibilityLabel="一鍵美顏自然程度" accessibilityValue={{min: 0, max: 150, now: Math.round(edit.beautyIntensity * 100)}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => {const intensity = Math.max(0, Math.min(1.5, edit.beautyIntensity + (event.nativeEvent.actionName === 'increment' ? .1 : -.1))); commit({...edit, beautyIntensity: intensity, retouchByFace: edit.oneTapEnabled ? oneTapRetouchValues(beautyScope, selectedFaceIndex, intensity) : edit.retouchByFace});}} onLayout={event => setBeautyBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => beginBeautyIntensity(event.nativeEvent.locationX)} onResponderMove={event => updateBeautyIntensity(event.nativeEvent.locationX)} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${edit.beautyIntensity / 1.5 * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${edit.beautyIntensity / 1.5 * 100}%`}]} /></View></View>
        <View style={styles.retouchSlider}><View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>筆刷羽化</Text><Text style={styles.sliderValue}>{Math.round(edit.feather * 100)}%</Text></View><View accessibilityRole="adjustable" accessibilityLabel="筆刷羽化" accessibilityValue={{min: 0, max: 100, now: Math.round(edit.feather * 100)}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => commit({...edit, feather: Math.max(0, Math.min(1, edit.feather + (event.nativeEvent.actionName === 'increment' ? .05 : -.05)))})} onLayout={event => setFeatherBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => {setUndoStack(stack => appendEditorHistory(stack, edit)); setRedoStack([]); setEdit(current => ({...current, feather: Math.max(0, Math.min(1, event.nativeEvent.locationX / featherBarWidth))}));}} onResponderMove={event => setEdit(current => ({...current, feather: Math.max(0, Math.min(1, event.nativeEvent.locationX / featherBarWidth))}))} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${edit.feather * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${edit.feather * 100}%`}]} /></View></View>
        {!faceReshapeEffect && <Text accessibilityRole="alert" style={styles.retouchWarning}>此裝置無法建立五官變形效果，其他修容工具仍可正常使用。</Text>}
        <Text style={styles.retouchMessage}>{faceAnalysis === 'detecting' ? '正在分析人臉輪廓與五官位置…' : faceAnalysis === 'ready' ? '手動工具依落點作用；一鍵美顏可選全部或目前人臉' : faceAnalysis === 'empty' ? '未定位人臉，可手動磨皮。請避開五官。' : '人臉分析失敗，仍可手動磨皮。請避開五官。'}</Text>
        {retouchFaces.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faceSelector}>{retouchFaces.map((_, index) => button(`臉 ${index + 1}`, () => selectRetouchFace(index), selectedFaceIndex === index))}</ScrollView>}
        {faceAnalysis === 'ready' && <Text style={styles.retouchStatus}>{(skinMaskForFace(retouchFaces[selectedFaceIndex])?.exclusions.length ?? 0) === 6 ? '✓ 臉型與五官定位完成' : '五官定位不完整，一鍵美顏會略過磨皮與膚色提亮。仍可手動磨皮。'}</Text>}
        <View style={styles.viewportControls}><Text style={styles.viewportHint}>單指使用工具 · 雙指縮放與移動畫面</Text><View style={styles.viewportActions}>{button('1×', () => {setEditZoom(1); setEditPan({x: 0, y: 0});}, editZoom === 1)}{button('2×', () => setEditZoom(2), editZoom === 2)}{canInspectPixels ? button(loadingOriginal ? '載入中…' : '100%', inspectFacePixels, !loadingOriginal && editZoom === pixelZoom, loadingOriginal) : button('3×', () => setEditZoom(3), editZoom === 3)}</View></View>
      </View>}
    </View> : section === 'adjust' ? <View style={styles.adjustments}>
      <EditorToolRail>
        {(Object.keys(adjustmentLabels) as AdjustmentKey[]).map(key => {
          const Icon = adjustmentIcons[key];
          const selected = adjustmentTool === key;
          return <Pressable key={key} accessibilityRole="tab" accessibilityLabel={adjustmentLabels[key]}
            accessibilityState={{selected, disabled: !!colorDraft}} disabled={!!colorDraft}
            onPress={() => {setAdjustmentTool(key); setEditorToolLabel('');}}
            accessibilityValue={{text: Math.round(previewAdjustments[key] * 100) + '%'}}
            style={({pressed}) => [styles.adjustmentOption, selected && styles.selected, pressed && styles.toolPressed]}>
            <Icon size={21} strokeWidth={1.8} color={selected ? colors.primarySoft : colors.textSecondary} />
            <Text numberOfLines={1} adjustsFontSizeToFit
              style={[styles.editorTabLabel, selected && styles.editorTabLabelActive]}>{adjustmentLabels[key]}</Text>
            {previewAdjustments[key] !== 0 && <View pointerEvents="none" style={styles.adjustedDot} />}
          </Pressable>;
        })}
      </EditorToolRail>
      <View style={styles.adjustmentCard}>
        <View style={styles.sliderLabelRow}>
          <Text style={styles.adjustmentName}>{adjustmentLabels[adjustmentTool]}</Text>
          <View style={styles.fineTune}>
            <Pressable accessibilityRole="button" accessibilityLabel={adjustmentLabels[adjustmentTool] + ' −1%'}
              disabled={!!colorDraft || adjustments[adjustmentTool] <= -1} onPress={() => stepAdjustment(-1)}
              style={({pressed}) => [styles.sliderReset, pressed && styles.toolPressed]}><Text style={styles.stepSymbol}>−</Text></Pressable>
            <Text style={styles.adjustValue}>{Math.round(previewAdjustments[adjustmentTool] * 100)}%</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={adjustmentLabels[adjustmentTool] + ' +1%'}
              disabled={!!colorDraft || adjustments[adjustmentTool] >= 1} onPress={() => stepAdjustment(1)}
              style={({pressed}) => [styles.sliderReset, pressed && styles.toolPressed]}><Text style={styles.stepSymbol}>+</Text></Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`重設${adjustmentLabels[adjustmentTool]}`}
            disabled={adjustments[adjustmentTool] === 0 || !!colorDraft}
            onPress={() => setAdjustment(adjustmentTool, 0)}
            style={[styles.sliderReset, adjustments[adjustmentTool] === 0 && styles.disabled]}>
            <Text style={styles.sliderResetText}>重設</Text>
          </Pressable>
        </View>
        <ColorSlider key={adjustmentTool} label={adjustmentLabels[adjustmentTool]} min={-1}
          value={previewAdjustments[adjustmentTool]}
          onPreview={value => setColorDraft(value === null ? null : {target: adjustmentTool, value})}
          onCommit={value => setAdjustment(adjustmentTool, value)} />
      </View>
    </View> : section === 'stretch' ? <VerticalStretchControls value={verticalStretch}
      onPreview={setStretchDraft} onCommit={commitStretch} /> : <View style={styles.cropTools}>
      <EditorToolRail>
        {button('比例', () => setCropMenu('aspect'), cropMenu === 'aspect', false, Proportions)}
        {button('翻轉／旋轉', () => setCropMenu('transform'), cropMenu === 'transform', false, FlipHorizontal2)}
        {button('透視修正', () => setCropMenu('perspective'), cropMenu === 'perspective', false, ScanLine)}
        {button('自由裁切', () => setCropMenu('position'), cropMenu === 'position', false, Focus)}
      </EditorToolRail>
      {cropMenu === 'aspect' ? (
        <EditorToolRail>
          {(['original', '1:1', '4:3', '3:2', '9:16'] as CropAspect[]).map(aspect => {
            const selected = aspect === geometry.cropAspect;
            const sourceAspect = Math.max(1, sourceImageWidth) / Math.max(1, sourceImageHeight);
            const rotatedAspect = geometry.rotation % 180 === 0 ? sourceAspect : 1 / sourceAspect;
            const ratio = cropAspectRatio(aspect, rotatedAspect);
            const label = aspect === 'original' ? '原始比例' : aspect;
            return <Pressable key={aspect} accessibilityRole="button" accessibilityLabel={label}
              accessibilityState={{selected}} style={[styles.aspectOption, selected && styles.selected]}
              onPress={() => {
                setEditorToolLabel(label);
                if (!selected) commit({...edit, geometry: {...geometry, cropAspect: aspect}});
              }}>
              <View style={[styles.aspectIcon, {
                width: 18 * Math.min(1, ratio), height: 18 / Math.max(1, ratio),
                borderColor: selected ? colors.primarySoft : colors.textSecondary,
              }]} />
            </Pressable>;
          })}
        </EditorToolRail>
      ) : (
        <ScrollView key={cropMenu} style={[styles.cropToolsScroll, {maxHeight: Math.min(156, Math.max(64, height * .24))}]} contentContainerStyle={styles.cropControls}
          keyboardShouldPersistTaps="handled">
          {cropMenu === 'transform' ? <>
            <EditorToolRail>
              {button('旋轉 90°', () => commit({...edit, geometry: {...geometry, rotation: ((geometry.rotation + 90) % 360) as PhotoGeometry['rotation']}}), false, false, RotateCw)}
              {button('水平翻轉', () => commit({...edit, geometry: {...geometry, mirrored: !geometry.mirrored}}), geometry.mirrored, false, FlipHorizontal2)}
            </EditorToolRail>
            <View style={styles.cropSliderRow}>
              <View style={styles.sliderLabelRow}>
                <Text style={styles.sliderLabel}>水平校正</Text>
                <Text style={styles.sliderValue}>{geometry.straighten > 0 ? '+' : ''}{geometry.straighten.toFixed(1)}°</Text>
              </View>
              <View
                accessibilityRole="adjustable"
                accessibilityLabel="任意角度水平校正"
                accessibilityValue={{min: -15, max: 15, now: geometry.straighten, text: `${geometry.straighten.toFixed(1)} 度`}}
                accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
                onAccessibilityAction={event => {
                  const step = event.nativeEvent.actionName === 'increment' ? .5 : -.5;
                  commit({...edit, geometry: {...geometry, straighten: Math.max(-15, Math.min(15, geometry.straighten + step))}});
                }}
                onLayout={event => setCropBarWidths(values => ({...values, straighten: event.nativeEvent.layout.width}))}
                onStartShouldSetResponder={() => (cropBarWidths.straighten ?? 0) > 0}
                onResponderGrant={event => {
                  setUndoStack(stack => appendEditorHistory(stack, edit));
                  setRedoStack([]);
                  updateStraighten(event.nativeEvent.locationX);
                }}
                onResponderMove={event => updateStraighten(event.nativeEvent.locationX)}
                style={styles.adjustmentSlider}>
                <View pointerEvents="none" style={styles.adjustmentTrack} />
                <View pointerEvents="none" style={[styles.adjustmentFill, {
                  left: `${50 + Math.min(0, geometry.straighten) / 30 * 100}%`,
                  width: `${Math.abs(geometry.straighten) / 30 * 100}%`,
                }]} />
                <View pointerEvents="none" style={[styles.adjustmentThumb, {left: `${(geometry.straighten + 15) / 30 * 100}%`}]} />
              </View>
            </View>
            {button('重設水平', () => commit({...edit, geometry: {...geometry, straighten: 0}}), geometry.straighten === 0)}
          </> : cropMenu === 'perspective' ? <>
            {cropSlider('perspectiveVertical', '垂直透視', geometry.perspectiveVertical)}
            {cropSlider('perspectiveHorizontal', '水平透視', geometry.perspectiveHorizontal)}
            {button('重設透視', () => commit({...edit, geometry: {...geometry, perspectiveVertical: 0, perspectiveHorizontal: 0}}), geometry.perspectiveVertical === 0 && geometry.perspectiveHorizontal === 0)}
          </> : <>
            {cropSlider('cropZoom', '縮放', geometry.cropZoom)}
            {cropSlider('cropOffsetX', '水平位置', geometry.cropOffsetX)}
            {cropSlider('cropOffsetY', '垂直位置', geometry.cropOffsetY)}
            {button('重設裁切位置', () => commit({...edit, geometry: {...geometry, cropZoom: 1, cropOffsetX: 0, cropOffsetY: 0}}), geometry.cropZoom === 1 && geometry.cropOffsetX === 0 && geometry.cropOffsetY === 0)}
          </>}
        </ScrollView>
      )}
    </View>}
    </ScrollView>}
    {!!editorToolLabel && <Text numberOfLines={1} accessibilityLiveRegion="polite" style={styles.editorToolCaption}>{editorToolLabel}</Text>}
    <View accessibilityRole="tablist" style={[styles.bottomTabs, {paddingBottom: Math.max(insets.bottom, 10)}]}>
      {editorTab('濾鏡', WandSparkles, () => {setSection('filters'); setToolsExpanded(true);}, section === 'filters', true)}
      {editorTab('修容', Sparkles, () => {setSection('retouch'); setToolsExpanded(true);}, section === 'retouch', true)}
      {editorTab('調整', SlidersHorizontal, () => {setSection('adjust'); setToolsExpanded(true);}, section === 'adjust', true)}
      {editorTab('裁切', Crop, () => {setSection('crop'); setToolsExpanded(true);}, section === 'crop', true)}
      {editorTab('拉長', ArrowUpDown, openStretch, section === 'stretch', true)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  preview: {flex: 1, minHeight: 100, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background},
  cropPreview: {overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderRadius: radii.large, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: '#000', shadowColor: '#000', shadowOpacity: .5, shadowRadius: 18, elevation: 9},
  cropGestureOverlay: {position: 'absolute', left: 0, right: 0, top: 0, bottom: 0},
  cropCorner: {position: 'absolute', width: 28, height: 28, borderColor: '#FFF0CF'},
  cropCornerTopLeft: {top: 7, left: 7, borderTopWidth: 3, borderLeftWidth: 3},
  cropCornerTopRight: {top: 7, right: 7, borderTopWidth: 3, borderRightWidth: 3},
  cropCornerBottomLeft: {bottom: 7, left: 7, borderBottomWidth: 3, borderLeftWidth: 3},
  cropCornerBottomRight: {bottom: 7, right: 7, borderBottomWidth: 3, borderRightWidth: 3},
  cropGestureHint: {position: 'absolute', bottom: 12, alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill, backgroundColor: 'rgba(0,0,0,.62)'},
  cropGestureHintText: {color: '#FFF', fontSize: 10, fontWeight: '700'},
  headerHistory: {flexDirection: 'row', gap: 6},
  headerIcon: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: 'rgba(255,255,255,.055)'},
  button: {minHeight: 44, justifyContent: 'center', backgroundColor: colors.card, borderRadius: radii.medium, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.border},
  buttonText: {color: colors.text, fontSize: 12, fontWeight: '600'},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  disabled: {opacity: .4},
  compareRow: {minHeight: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  compare: {minWidth: 44, minHeight: 44, flexShrink: 1, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  filterHeader: {flexDirection: 'row', alignItems: 'center', paddingRight: 8},
  filterCategoryScroll: {flex: 1},
  filterStrengthButton: {minWidth: 44, minHeight: 44, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.border},
  categories: {flexGrow: 1, gap: 6, paddingHorizontal: 8, paddingVertical: 3},
  category: {flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 15, backgroundColor: '#20262C', borderWidth: 1, borderColor: '#343C43'},
  filters: {flexGrow: 1, justifyContent: 'space-evenly', gap: 9, paddingHorizontal: 14, paddingVertical: 7},
  toolScroll: {flexGrow: 0, flexShrink: 1},
  filterCard: {width: 76, height: 78, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 16, backgroundColor: '#20262C', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)'},
  filterFavorite: {position: 'absolute', zIndex: 2, top: 4, right: 7, color: colors.primarySoft, fontSize: 12},
  filterSwatch: {width: 50, height: 36, borderRadius: 7, overflow: 'hidden', backgroundColor: '#3c464d'},
  filterPlaceholder: {color: '#FFF0CF', fontSize: 16, fontWeight: '700', textAlign: 'center', lineHeight: 36},
  fineTune: {flexDirection: 'row', alignItems: 'center'},
  stepSymbol: {color: colors.primarySoft, fontSize: 21},
  adjustValue: {minWidth: 46, color: '#fff', textAlign: 'center', fontSize: 12, fontVariant: ['tabular-nums']},
  strengthControl: {paddingHorizontal: 18, paddingVertical: 10, gap: 8},
  strengthBar: {height: 44, justifyContent: 'center', borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.025)'},
  strengthFill: {position: 'absolute', left: 0, height: 5, borderRadius: 3, backgroundColor: '#D7B978'},
  strengthThumb: {position: 'absolute', marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFF0CF', borderWidth: 2, borderColor: '#9A7B42', shadowColor: '#D7B978', shadowOpacity: .5, shadowRadius: 5, elevation: 4},
  adjustments: {gap: 4, paddingBottom: 4},
  adjustmentOption: {minWidth: 44, minHeight: 52, gap: 3, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface},
  cropTools: {flexShrink: 0, paddingBottom: 4},
  cropToolsScroll: {flexGrow: 0},
  cropControls: {paddingHorizontal: 12, gap: 4},
  iconButton: {minWidth: 44, minHeight: 44, alignItems: 'center'},
  aspectOption: {minWidth: 44, minHeight: 48, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 10, borderWidth: 1, borderColor: 'transparent'},
  aspectIcon: {borderWidth: 1.5, borderRadius: 2},
  cropGroupLabel: {width: '100%', color: colors.textSecondary, textAlign: 'center', fontSize: 11, marginTop: 2},
  cropSliderRow: {width: '100%', paddingHorizontal: 8, gap: 2},
  adjustmentCard: {paddingHorizontal: 12, paddingTop: 4, gap: 2, borderRadius: 14, backgroundColor: '#202830'},
  adjustmentSlider: {height: 44, justifyContent: 'center'},
  adjustmentTrack: {position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 2, backgroundColor: '#46515A'},
  adjustmentFill: {position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.primary},
  metadataToggle: {minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  metadataToggleActive: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  metadataToggleWarning: {borderColor: '#E5A35E', backgroundColor: 'rgba(139,79,28,.22)'},
  metadataTitle: {color: colors.text, fontSize: 13, fontWeight: '800'},
  metadataDescription: {color: colors.textSecondary, fontSize: 11, lineHeight: 16},
  metadataState: {color: colors.primarySoft, fontSize: 12, fontWeight: '900'},
  adjustmentThumb: {position: 'absolute', marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.primary},
  retouchTools: {flexShrink: 0, backgroundColor: colors.surface},
  retouchToolbar: {flexDirection: 'row', alignItems: 'center', paddingLeft: 8, borderTopWidth: 1, borderColor: colors.border},
  retouchToolScroll: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 56},
  retouchToolsContent: {paddingVertical: 8, gap: 8},
  healShortcut: {minHeight: 44, alignItems: 'center', justifyContent: 'center'},
  retouchMessage: {color: '#AAB2B9', fontSize: 11, paddingHorizontal: 16},
  retouchOptions: {gap: 8, paddingHorizontal: 14},
  faceSelector: {gap: 8, paddingHorizontal: 14},
  retouchStatus: {color: '#D7B978', fontSize: 10, paddingHorizontal: 16},
  viewportControls: {marginHorizontal: 12, paddingHorizontal: 11, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 13, backgroundColor: 'rgba(255,255,255,.035)'},
  viewportHint: {flex: 1, color: colors.textMuted, fontSize: 10},
  viewportActions: {flexDirection: 'row', gap: 6},
  beautyScopeRow: {marginHorizontal: 12, paddingHorizontal: 12, paddingVertical: 8, gap: 6, borderRadius: 14, backgroundColor: 'rgba(255,255,255,.035)'},
  retouchSettingsButton: {width: 60},
  retouchToolCard: {minWidth: 44, minHeight: 52, gap: 3, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  retouchToolCardActive: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  retouchToolName: {color: colors.text, fontSize: 13, fontWeight: '800'},
  retouchSlider: {marginHorizontal: 12, paddingHorizontal: 12, paddingVertical: 7, gap: 2, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.035)'},
  healPanel: {marginHorizontal: 12, padding: 13, gap: 6, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(215,185,120,.22)', backgroundColor: colors.primaryMuted},
  healActions: {flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 3},
  sliderLabelRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  sliderValueActions: {flexDirection: 'row', alignItems: 'center', gap: 9},
  sliderLabel: {color: '#E8ECEF', fontSize: 12, fontWeight: '600'},
  sliderValue: {color: '#FFF0CF', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums']},
  sliderReset: {minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8},
  sliderResetText: {color: colors.primarySoft, fontSize: 13, fontWeight: '700'},
  retouchHint: {color: '#727C84', fontSize: 10, paddingHorizontal: 16, paddingTop: 2},
  retouchWarning: {color: '#E8A0A0', fontSize: 11, lineHeight: 16, paddingHorizontal: 16},
  adjustmentName: {flexShrink: 1, color: '#fff0cf', fontWeight: '700'},
  editorToolCaption: {color: colors.primarySoft, textAlign: 'center', fontSize: 12, paddingVertical: 3},
  bottomTabs: {gap: 4, flexShrink: 0, paddingTop: 8, paddingHorizontal: 8, flexDirection: 'row', borderTopWidth: 1, borderColor: 'rgba(215,185,120,0.14)', backgroundColor: colors.surface, borderTopLeftRadius: radii.large, borderTopRightRadius: radii.large, shadowColor: '#000', shadowOpacity: .45, shadowRadius: 16, elevation: 18},
  toolsToggle: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  toolPanel: {flexGrow: 0, flexShrink: 1, backgroundColor: colors.surface},
  adjustedDot: {position: 'absolute', top: 5, right: 5, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary},
  activeTab: {backgroundColor: colors.primaryMuted},
  toolPressed: {opacity: 0.65},
  editorTab: {borderRadius: 12, flexGrow: 1, flexBasis: 44, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 3},
  editorTabLabel: {maxWidth: '100%', color: colors.textSecondary, fontSize: 12, fontWeight: '500'},
  editorTabLabelActive: {color: '#FFF0CF', fontWeight: '700'},
  editorIndicator: {position: 'absolute', bottom: 0, width: 20, height: 2, borderRadius: 2, backgroundColor: '#D7B978'},
  modalBackdrop: {flex: 1, justifyContent: 'flex-end', padding: 18, backgroundColor: 'rgba(0,0,0,.58)'},
  moreMenu: {gap: 10, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface},
  moreMenuTitle: {color: colors.text, fontSize: 16, fontWeight: '800'},
  moreMenuDanger: {minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: 'rgba(220,82,82,.15)', borderWidth: 1, borderColor: 'rgba(220,82,82,.45)'},
  moreMenuDangerText: {color: colors.danger, fontWeight: '800'},
  moreMenuCancel: {minHeight: 44, alignItems: 'center', justifyContent: 'center'},
  exportBackdrop: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,.68)'},
  exportCard: {width: '100%', maxWidth: 320, alignItems: 'center', gap: 13, padding: 24, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong},
  exportTitle: {color: colors.text, fontSize: 17, fontWeight: '900'},
  exportProgress: {color: colors.primarySoft, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums']},
  exportTrack: {width: '100%', height: 6, overflow: 'hidden', borderRadius: 3, backgroundColor: colors.border},
  exportFill: {height: '100%', backgroundColor: colors.primary},
  exportCancel: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border},
});
