import {saveEditorDraft, type EditorDraft} from '../../store/editorDraft';
import {OriginalCompareButton} from '../../components/Filters/OriginalCompareButton';
import {CompareHandle} from '../../components/Filters/CompareHandle';
import {filterStrengthFor, rememberFilter, rememberStrength} from '../../store/filterLibrary';
import {FilmLayer} from '../../filters/filmRender';
import {RetouchLoupe, BrushRing} from '../../components/Filters/RetouchLoupe';
import {CompareRow} from '../../components/Filters/CompareRow';
import {EditorHeader} from '../../components/Filters/EditorHeader';
import {invertPerspectiveMatrix, perspectiveMatrix, projectPerspectivePoint} from '../../utils/perspective';
import {EditorToolRail} from '../../components/Filters/EditorToolRail';
import {verticalStretchEffect} from '../../filters/verticalStretch';
import {defaultVerticalStretch, hasVerticalStretch, previewStretchEdges, sourceStretchY, type VerticalStretch} from '../../filters/verticalStretchModel';
import {VerticalStretchControls, VerticalStretchGuides} from '../../components/Filters/VerticalStretchControls';
import {innerMouthContour, protectSkinMask} from '../../filters/skinMask';
import {clipBrushToFeature, makeBrushFeaturePath, makeBrushProtectionPaths, makeEyeProtectionPaths, featheredSkinMask, makeSkinMaskPath, protectBrushPath, protectedRoundedPath} from '../../filters/skinMaskPath';
import {Alert, Pressable, Text, View} from '../../i18n/components';
import {oneTapBeautyValues} from '../../utils/oneTapBeauty';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppState, AccessibilityInfo, BackHandler, LayoutAnimation, Modal, PanResponder, PixelRatio, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {useCanvasRef, BlurMask, Canvas, Circle, ColorMatrix, Group, FilterMode, Image as SkiaImage, ImageShader, Line, Mask, MipmapMode, Paint, Path, Rect, RoundedRect, RuntimeShader, Shader, Skia, useImage} from '@shopify/react-native-skia';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ArrowUpDown, Bandage, Minimize2, Eraser, Eye, Focus, Heart, MoveDown, ScanFace, ScanLine, Smile, SunMoon, Blend, ChevronDown, ChevronUp, Contrast, Crop, Droplets, Ellipsis, FlipHorizontal2, Moon, Proportions, Redo2, RotateCw, SlidersHorizontal, Sparkles, Sun, SunDim, Thermometer, Undo2, WandSparkles, type LucideIcon} from 'lucide-react-native';
import {useImageFaceDetector} from 'react-native-vision-camera-face-detector';
import {selectPhotoFilter, darkCircleMatrix, orientedCropRect, positionedCropRect, repositionCropFromDisplayDrag, straightenCoverScale, cropAspectRatio, editMatrix, filterCategories, filters, fitAspectWithin, identity, initialAdjustments, initialGeometry, initialRetouch, localizedBrightnessMatrix, localizedRosyMatrix, type CropAspect, type FaceRegion, type HealSpot, type ManualBrushStroke, type ManualBrushTool, type ManualWarpStroke, type ManualWarpTool, type PhotoAdjustments, type PhotoGeometry, type RetouchPoint, type RetouchSettings, type SkinMask} from '../../filters';
import {FilterStrip} from '../../components/Filters/FilterStrip';
import {ColorSlider} from '../../components/Filters/ColorSlider';
import {mapOutputPointToReshapeSource, reshapePreviewBounds} from '../../filters/faceReshapeModel';
import {faceReshapeEffect, faceReshapeUniformBatches} from '../../filters/faceReshape';
import {isSkinBrush, addBrushDabs, darkCircleLayers, appendBrushPoint, BRUSH_FEATHER_LAYERS, featherLayerOpacity, healBlendLayers, eraseManualRetouch, makeWarpStroke, MAX_MANUAL_WARPS, smoothingBlurRadius, warpEndFromDrag} from '../../filters/manualRetouch';
import {automaticSmoothingParameters, skinSmoothingEffect, skinSmoothingUniforms} from '../../filters/skinSmoothing';
import type {PhotoExportOptions} from '../../filters/saveFilteredPhoto';
import {colors, radii} from '../../theme';
import {appendEditorHistory, centerEditorPoint, clampEditorPan, clampEditorZoom, zoomFromPinch} from '../../utils/editorViewport';

type Props = {
  draftSource?: Promise<string>;
  initialDraft?: EditorDraft | null;
  photoId?: string;
  exportProgress?: number;
  onCancelExport?: () => void;
  path: string;
  importedPhoto?: boolean;
  saving: boolean;
  sharing: boolean;
  initialFilterIndex: number;
  initialFilterStrength: number;
  onCancel: () => void;
  onRequestPremium?: () => boolean;
  trialPanel?: React.ReactNode;
  onSave: (matrix: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: PhotoExportOptions) => void;
  onShare: (matrix: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: PhotoExportOptions) => void;
};

type AdjustmentKey = keyof PhotoAdjustments;
type FaceRetouchValues = {smoothing: number; whitening: number; rosy: number; brightEyes: number; teethWhitening: number; darkCircle: number; slimFace: number; chin: number; largeEyes: number; smallNose: number};
type EditState = {filterIndex: number; strength: number; adjustments: PhotoAdjustments; geometry: PhotoGeometry; oneTapEnabled: boolean; beautyIntensity: number; feather: number; retouchByFace: Record<number, FaceRetouchValues>; healSpots: HealSpot[]; brushStrokes: ManualBrushStroke[]; warpStrokes: ManualWarpStroke[]};
type RetouchTool = 'smooth' | 'whiten' | 'rosy' | 'brightEyes' | 'teeth' | 'darkCircle' | 'slimFace' | 'chin' | 'largeEyes' | 'smallNose' | 'heal' | 'eraser';
type RetouchContourKey = 'FACE' | 'LEFT_EYE' | 'RIGHT_EYE' | 'LEFT_EYEBROW_TOP' | 'LEFT_EYEBROW_BOTTOM' | 'RIGHT_EYEBROW_TOP' | 'RIGHT_EYEBROW_BOTTOM' | 'UPPER_LIP_TOP' | 'UPPER_LIP_BOTTOM' | 'LOWER_LIP_TOP' | 'LOWER_LIP_BOTTOM' | 'NOSE_BRIDGE' | 'NOSE_BOTTOM';
type RetouchFace = {bounds: FaceRegion; yawAngle?: number; eyes: Array<{x: number; y: number}>; contours: Partial<Record<RetouchContourKey, Array<{x: number; y: number}>>>};
const adjustmentLabels: Record<AdjustmentKey, string> = {exposure: '曝光', contrast: '對比', saturation: '飽和', temperature: '色溫', highlights: '高光', shadows: '陰影', fade: '褪色'};
const adjustmentIcons: Record<AdjustmentKey, LucideIcon> = {
  exposure: Sun, contrast: Contrast, saturation: Droplets, temperature: Thermometer,
  highlights: SunDim, shadows: Moon, fade: Blend,
};
const cropAspects: CropAspect[] = ['original', '1:1', '4:3', '3:2', '9:16'];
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

export function EditorScreen({draftSource, initialDraft, photoId, exportProgress = 0, onCancelExport, path, importedPhoto = false, saving, sharing, initialFilterIndex, initialFilterStrength, onCancel, onSave, onShare, onRequestPremium, trialPanel}: Props) {
  const insets = useSafeAreaInsets();
  const {width: windowWidth, height} = useWindowDimensions();
  const width = Math.max(0, windowWidth - insets.left - insets.right);
  const image = useImage(`file://${path}`);
  const initialState = useMemo<EditState>(() => ({filterIndex: initialFilterIndex, strength: initialFilterStrength, adjustments: initialAdjustments, geometry: initialGeometry, oneTapEnabled: false, beautyIntensity: 1, feather: 1, retouchByFace: {}, healSpots: [], brushStrokes: [], warpStrokes: []}), [initialFilterIndex, initialFilterStrength]);
  const [edit, setEdit] = useState<EditState>(initialDraft?.edit ?? initialState);
  const [beautyScope, setBeautyScope] = useState<'all' | 'selected'>('all');
  const [beautyBarWidth, setBeautyBarWidth] = useState(1);
  const [featherBarWidth, setFeatherBarWidth] = useState(1);
  const [undoStack, setUndoStack] = useState<EditState[]>([]);
  const [redoStack, setRedoStack] = useState<EditState[]>([]);
  const [section, updateSection] = useState<'filters' | 'retouch' | 'adjust' | 'crop' | 'stretch'>('filters');
  const [adjustmentTool, setAdjustmentTool] = useState<AdjustmentKey>('exposure');
  const [colorDraft, setColorDraft] = useState<{target: 'strength' | AdjustmentKey; value: number} | null>(null);
  const reduceMotion = useRef(false);
  const [moreVisible, setMoreVisible] = useState(false);
  const [showExportSettings, setShowExportSettings] = useState(false);
  const [exportQuality, setExportQuality] = useState<PhotoExportOptions['quality']>(initialDraft?.exportQuality ?? 95);
  const [exportMaxDimension, setExportMaxDimension] = useState<PhotoExportOptions['maxDimension']>(initialDraft?.exportMaxDimension ?? null);
  const [preserveMetadata, setPreserveMetadata] = useState(initialDraft?.preserveMetadata ?? false);
  const [includeLocation, setIncludeLocation] = useState(initialDraft?.includeLocation ?? false);
  const exportOptions = {quality: exportQuality, maxDimension: exportMaxDimension, preserveMetadata, includeLocation};
  const submitting = useRef(false);
  const closed = useRef(false);
  const [preparing, setPreparing] = useState(false);
  useEffect(() => {
    closed.current = false;
    return () => {closed.current = true;};
  }, []);
  const draftWarning = useRef(false);
  const persist = useCallback(async () => {
    if (!draftSource) return;
    const source = await draftSource;
    if (closed.current) return;
    await saveEditorDraft({version: 3, path: source, photoId: photoId ?? path, imported: importedPhoto, edit,
      exportQuality, exportMaxDimension, preserveMetadata, includeLocation, updatedAt: Date.now()});
  }, [draftSource, edit, exportMaxDimension, exportQuality, importedPhoto, includeLocation, path, photoId, preserveMetadata]);
  useEffect(() => {
    if (saving || sharing || !draftSource) return;
    const save = () => !submitting.current && persist().catch(() => {
      if (closed.current) return;
      if (!draftWarning.current) Alert.alert('無法保存草稿', '編輯仍保留在畫面，請釋放儲存空間後重試。');
      draftWarning.current = true;
    });
    const timer = setTimeout(save, 300);
    const sub = AppState.addEventListener('change', state => {if (state !== 'active') save();});
    return () => {clearTimeout(timer); sub.remove();};
  }, [draftSource, persist, saving, sharing]);
  const [editorToolLabel, setEditorToolLabel] = useState('');
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [cropMenu, setCropMenu] = useState<'aspect' | 'transform' | 'position' | 'straighten' | 'perspective' | null>('aspect');
  const retouchActive = toolsExpanded && section === 'retouch';
  const discardPromptOpen = useRef(false);
  const requestDiscard = useCallback(() => {
    if (submitting.current || saving || sharing || discardPromptOpen.current) return;
    if (importedPhoto && !initialDraft && edit === initialState && exportQuality === 95 &&
      !exportMaxDimension && !preserveMetadata) {closed.current = true; onCancel(); return;}
    discardPromptOpen.current = true;
    Alert.alert('照片尚未儲存', importedPhoto ? '離開後，這次編輯的內容會消失。' : '離開後，這張照片和編輯內容都會消失。', [
      {text: '繼續編輯', style: 'cancel', onPress: () => {discardPromptOpen.current = false;}},
      {text: importedPhoto ? '放棄編輯' : '放棄照片', style: 'destructive', onPress: () => {
        discardPromptOpen.current = false;
        closed.current = true;
        onCancel();
      }},
    ], {cancelable: false});
  }, [edit, exportMaxDimension, exportQuality, importedPhoto, initialDraft, initialState, onCancel, preserveMetadata, saving, sharing]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestDiscard();
      return true;
    });
    return () => subscription.remove();
  }, [requestDiscard]);
  const toggleTools = () => {
    setEditorToolLabel('');
    setColorDraft(null);
    if (!reduceMotion.current) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setMoreVisible(false);
    setToolsExpanded(expanded => !expanded);
  };
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(value => {reduceMotion.current = value;}).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {reduceMotion.current = value;});
    return () => subscription.remove();
  }, []);
  const setSection = (next: typeof section) => {
    setColorDraft(null);
    if (!reduceMotion.current) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setMoreVisible(false);
    updateSection(next);
    setToolsExpanded(true);
  };
  const [faceAnalysis, setFaceAnalysis] = useState<'detecting' | 'ready' | 'empty' | 'error'>('detecting');
  const [retouchFaces, setRetouchFaces] = useState<RetouchFace[]>([]);
  const [selectedFaceIndex, setSelectedFaceIndex] = useState(0);
  const [retouchTool, setRetouchTool] = useState<RetouchTool>('smooth');
  const [healSource, setHealSource] = useState<RetouchPoint | null>(null);
  const [pickingHealSource, setPickingHealSource] = useState(true);
  const [healBrushSize, setHealBrushSize] = useState(.028);
  const [manualBrushSize, setManualBrushSize] = useState(.035);
  const [manualStrength, setManualStrength] = useState(.8);
  const [manualBarWidth, setManualBarWidth] = useState(1);
  const [brushSizeBarWidth, setBrushSizeBarWidth] = useState(1);
  const [editZoom, setEditZoom] = useState(1);
  const [editPan, setEditPan] = useState({x: 0, y: 0});
  const editZoomRef = useRef(1); const editPanRef = useRef(editPan);
  const dragStart = useRef(editPan);
  const pinchStart = useRef({distance: 0, scale: 1, centerX: 0, centerY: 0, panX: 0, panY: 0});
  const draftErasePoints = useRef<RetouchPoint[]>([]);
  const strokeStart = useRef<RetouchPoint | null>(null);
  const draftWarpRef = useRef<ManualWarpStroke | null>(null);
  const [draftWarp, setDraftWarp] = useState<ManualWarpStroke | null>(null);
  const draftBrushRef = useRef<ManualBrushStroke | null>(null);
  const [draftBrush, setDraftBrush] = useState<ManualBrushStroke | null>(null);
  const photoCanvas = useCanvasRef();
  const [brushCursor, setBrushCursor] = useState<RetouchPoint | null>(null);
  const [sizingBrush, setSizingBrush] = useState(false);
  const usedPinch = useRef(false);
  const faceDetectorOptions = useMemo(() => ({performanceMode: 'accurate' as const, runLandmarks: true, runContours: true, minFaceSize: 0.08}), []);
  const faceDetector = useImageFaceDetector(faceDetectorOptions);
  const [category, setCategory] = useState('全部');
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitPosition, setSplitPosition] = useState(.5);
  const [comparing, setComparing] = useState(false);
  const [filterStrengthOpen, setFilterStrengthOpen] = useState(false);
  const [retouchSettingsOpen, setRetouchSettingsOpen] = useState(false);
  const categories = useMemo(() => ['全部', '收藏', '最近使用', ...filterCategories], []);

  const {filterIndex, strength, adjustments, geometry} = edit;
  const [geometryDraft, setGeometryDraft] = useState<{key: 'straighten' | 'perspectiveVertical' | 'perspectiveHorizontal'; value: number} | null>(null);
  const straighten = geometryDraft?.key === 'straighten' ? geometryDraft.value : geometry.straighten ?? 0;
  const perspectiveVertical = geometryDraft?.key === 'perspectiveVertical' ? geometryDraft.value : geometry.perspectiveVertical ?? 0;
  const perspectiveHorizontal = geometryDraft?.key === 'perspectiveHorizontal' ? geometryDraft.value : geometry.perspectiveHorizontal ?? 0;
  const previewRotation = geometry.rotation + straighten;
  useEffect(() => {setGeometryDraft(null);}, [section, toolsExpanded, cropMenu]);
  const [stretchDraft, setStretchDraft] = useState<VerticalStretch | null>(null);
  const verticalStretch = stretchDraft ?? geometry.verticalStretch ?? defaultVerticalStretch;
  const stretchToolOpen = toolsExpanded && section === 'stretch';
  const previewStrength = colorDraft?.target === 'strength' ? colorDraft.value : strength;
  const previewAdjustments = useMemo(() => colorDraft && colorDraft.target !== 'strength'
    ? {...adjustments, [colorDraft.target]: colorDraft.value} : adjustments, [adjustments, colorDraft]);
  const film = useMemo(() => selectPhotoFilter(filterIndex, previewStrength), [filterIndex, previewStrength]);
  const matrixIndex = film ? 0 : filterIndex;
  const matrix = useMemo(() => editMatrix(matrixIndex, previewStrength, previewAdjustments), [matrixIndex, previewStrength, previewAdjustments]);
  const availableHeight = height - insets.top - insets.bottom;
  // Reserve room for the first brush slider above the fixed tabs on shorter screens.
  const previewRatio = retouchActive && availableHeight >= 740 ? .43 : .32;
  const usableWidth = width;
  const splitLayout = usableWidth >= 600 && usableWidth > availableHeight;
  const previewMinimum = splitLayout ? 0 : Math.max(72, Math.min(360, availableHeight * previewRatio));
  const [previewHeight, setPreviewHeight] = useState(Math.max(120, height - 390 - insets.top - insets.bottom));
  const viewportWidth = Math.max(1, splitLayout ? Math.ceil(usableWidth / 2) : usableWidth);
  const sourceAspect = image ? image.width() / image.height() : viewportWidth / previewHeight;
  const rotatedSourceAspect = geometry.rotation % 180 === 0 ? sourceAspect : 1 / sourceAspect;
  const cropPositionOpen = toolsExpanded && section === 'crop' && cropMenu === 'position';
  const cropPreview = fitAspectWithin(Math.max(0, viewportWidth - 8), Math.max(0, previewHeight - 4), cropAspectRatio(geometry.cropAspect, rotatedSourceAspect));
  const outputHeight = useMemo(() => {
    if (!image) return undefined;
    const crop = orientedCropRect(image.width(), image.height(), geometry);
    return Math.ceil(crop.endY) - Math.floor(crop.startY);
  }, [geometry, image]);
  const splitViewportX = cropPreview.width * splitPosition;
  const previewCanvasWidth = geometry.rotation % 180 === 0 ? cropPreview.width : cropPreview.height;
  const previewCanvasHeight = geometry.rotation % 180 === 0 ? cropPreview.height : cropPreview.width;
  const previewMapping = useMemo(() => {
    if (!image) return null;
    const crop = positionedCropRect(image.width(), image.height(), geometry.cropAspect,
      geometry.rotation, geometry.cropZoom, geometry.cropOffsetX, geometry.cropOffsetY);
    const scale = previewCanvasWidth / (crop.endX - crop.startX);
    return {scale, offsetX: -crop.startX * scale, offsetY: -crop.startY * scale};
  }, [geometry.cropAspect, geometry.cropOffsetX, geometry.cropOffsetY, geometry.cropZoom, geometry.rotation, image, previewCanvasWidth]);
  const imageBounds = previewMapping && image ? {
    x: previewMapping.offsetX, y: previewMapping.offsetY,
    width: image.width() * previewMapping.scale, height: image.height() * previewMapping.scale,
  } : {x: 0, y: 0, width: previewCanvasWidth, height: previewCanvasHeight};
  const straightenScale = straightenCoverScale(previewCanvasWidth, previewCanvasHeight, straighten);
  const previewPerspective = useMemo(() => perspectiveMatrix(previewCanvasWidth, previewCanvasHeight, perspectiveVertical, perspectiveHorizontal),
    [previewCanvasWidth, previewCanvasHeight, perspectiveVertical, perspectiveHorizontal]);
  const inversePerspective = useMemo(() => invertPerspectiveMatrix(previewPerspective), [previewPerspective]);
  const pixelZoom = previewMapping ? 1 / (previewMapping.scale * PixelRatio.get() * straightenScale) : 0;
  const canInspectPixels = Number.isFinite(pixelZoom) && pixelZoom >= 1;
  const maxEditZoom = canInspectPixels ? Math.max(5, pixelZoom) : 5;
  const clampedPan = clampEditorPan(editPan.x, editPan.y, editZoom, cropPreview.width, cropPreview.height, maxEditZoom);
  const previewPlacement = [
    {translateX: (cropPreview.width - previewCanvasWidth) / 2},
    {translateY: (cropPreview.height - previewCanvasHeight) / 2},
  ];
  const previewOrigin = {x: previewCanvasWidth / 2, y: previewCanvasHeight / 2};
  const previewTransform = [
    {translateX: clampedPan.x}, {translateY: clampedPan.y}, {scale: editZoom * straightenScale},
    {scaleX: geometry.mirrored ? -1 : 1}, {rotate: previewRotation * Math.PI / 180},
  ];
  const stretchHeight = cropPreview.height * editZoom;
  const previewPixelRatio = PixelRatio.get();
  const previewPixelHeight = stretchHeight * previewPixelRatio;
  const stretchWindow = useMemo(() => previewStretchEdges(verticalStretch, outputHeight, previewPixelHeight),
    [verticalStretch, outputHeight, previewPixelHeight]);
  const previewStretchEnabled = !comparing && !(toolsExpanded && section === 'crop') && hasVerticalStretch(stretchWindow);
  const stretchTop = (cropPreview.height - stretchHeight) / 2 + clampedPan.y;
  const stretchLayer = previewStretchEnabled && verticalStretchEffect && stretchHeight > 0
    ? <Paint><RuntimeShader source={verticalStretchEffect} uniforms={{top: stretchTop * previewPixelRatio, height: previewPixelHeight, edges: stretchWindow, rowStep: Math.max(1, previewPixelHeight / (outputHeight || previewPixelHeight))}} /></Paint>
    : undefined;
  editZoomRef.current = editZoom;
  editPanRef.current = clampedPan;
  const healSpotClips = useMemo(() => {
    if (!previewMapping) return [];
    return edit.healSpots.map(spot => healBlendLayers(edit.feather, spot.strength).map(layer => {
      const radius = spot.radius * layer.radius * previewMapping.scale;
      const x = previewMapping.offsetX + spot.x * previewMapping.scale;
      const y = previewMapping.offsetY + spot.y * previewMapping.scale;
      const clip = Skia.RRectXY(Skia.XYWHRect(x - radius, y - radius, 2 * radius, 2 * radius), radius, radius);
      return {clip, opacity: layer.opacity};
    }));
  }, [edit.feather, edit.healSpots, previewMapping]);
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
    [...brushProtection.skin, ...brushProtection.eyes].forEach(maskPath => maskPath.dispose());
    brushProtection.brightEyes?.dispose();
    brushProtection.teeth?.dispose();
  }, [brushProtection]);
  const previewBrushStrokes = useMemo(() => {
    if (!previewMapping) return [];
    return [...edit.brushStrokes, ...(draftBrush ? [draftBrush] : [])].map(stroke => {
      const paths = BRUSH_FEATHER_LAYERS.map(layer => {
        const pathValue = Skia.Path.Make();
        addBrushDabs(pathValue, stroke.points, stroke.radius * layer.radius, previewMapping.scale, previewMapping.offsetX, previewMapping.offsetY);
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
      protectedEyes.forEach(maskPath => maskPath.dispose());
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
    setEditPan(centerEditorPoint(offset, cropPreview, pixelZoom, previewRotation, geometry.mirrored, straightenScale));
  };
  const retouchSettings = useMemo<RetouchSettings>(() => ({feather: edit.feather, healSpots: edit.healSpots, brushStrokes: edit.brushStrokes, warpStrokes: edit.warpStrokes, faces: retouchFaces.map((face, index) => {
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
  }).filter(face => edit.brushStrokes.length > 0 || face.smoothing > 0 || face.whitening > 0 || face.rosy > 0 || face.brightEyes > 0 || face.teethWhitening > 0 || face.darkCircle > 0 || face.slimFace > 0 || face.chin > 0 || face.largeEyes > 0 || face.smallNose > 0)}), [edit.feather, edit.brushStrokes, edit.healSpots, edit.oneTapEnabled, edit.retouchByFace, edit.warpStrokes, retouchFaces]);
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
  const commit = useCallback((next: EditState) => {setUndoStack(stack => appendEditorHistory(stack, edit)); setRedoStack([]); setEdit(next);}, [edit]);
  const commitStretch = (value: VerticalStretch) => {
    const previous = geometry.verticalStretch ?? defaultVerticalStretch;
    if (previous.start === value.start && previous.end === value.end && previous.amount === value.amount) return;
    commit({...edit, geometry: {...geometry, verticalStretch: value}});
  };
  const openStretch = () => {
    setSection('stretch');
    setEditZoom(1);
    setEditPan({x: 0, y: 0});
  };
  const stepAdjustment = (step: -1 | 1) => {
    const percent = Math.round(adjustments[adjustmentTool] * 100) + step;
    setAdjustment(adjustmentTool, Math.max(-100, Math.min(100, percent)) / 100);
  };
  const setAdjustment = (key: AdjustmentKey, value: number) => {
    if (value !== adjustments[key]) commit({...edit, adjustments: {...adjustments, [key]: value}});
  };
  const cropGestureStart = useRef({original: null as EditState | null, geometry: initialGeometry, latest: initialGeometry, distance: 0, pinching: false});
  const cropGesture = useMemo(() => {
    const pinchDistance = ([first, second]: ReadonlyArray<{pageX: number; pageY: number}>) =>
      first && second ? Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY) : 0;

    const beginPinch = (distance: number) => {
      const start = cropGestureStart.current;
      start.geometry = start.latest;
      start.distance = distance;
      start.pinching = true;
    };

    const applyGeometry = (nextGeometry: PhotoGeometry) => {
      const start = cropGestureStart.current;
      if (start.latest.cropZoom === nextGeometry.cropZoom &&
          start.latest.cropOffsetX === nextGeometry.cropOffsetX &&
          start.latest.cropOffsetY === nextGeometry.cropOffsetY) return;
      const original = start.original;
      if (original) {
        start.original = null;
        setUndoStack(stack => appendEditorHistory(stack, original));
        setRedoStack([]);
      }
      start.latest = nextGeometry;
      setEdit(current => ({...current, geometry: nextGeometry}));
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
          applyGeometry({...start.latest, cropZoom: zoomFromPinch(start.geometry.cropZoom ?? 1, start.distance, distance, 3)});
        } else if (!start.pinching) {
          const origin = start.geometry;
          const offsets = repositionCropFromDisplayDrag(origin, image.width(), image.height(), gesture.dx, gesture.dy, previewMapping.scale * straightenScale);
          applyGeometry({...origin, ...offsets});
        }
      },
    });
  }, [edit, image, previewMapping, straightenScale]);
  const undo = () => {const previous = undoStack[undoStack.length - 1]; if (!previous) return; setUndoStack(stack => stack.slice(0, -1)); setRedoStack(stack => [edit, ...stack]); setEdit(previous);};
  const redo = () => {const next = redoStack[0]; if (!next) return; setRedoStack(stack => stack.slice(1)); setUndoStack(stack => appendEditorHistory(stack, edit)); setEdit(next);};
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
    if (!edit.oneTapEnabled && onRequestPremium?.() === false) return;
    if (edit.oneTapEnabled) {commit({...edit, oneTapEnabled: false}); return;}
    if (!retouchFaces.length) return;
    commit({...edit, retouchByFace: oneTapRetouchValues(beautyScope), oneTapEnabled: true});
  };
  const applyBeautyPreset = (intensity: number) => {
    if (!retouchFaces.length || onRequestPremium?.() === false) return;
    commit({...edit, beautyIntensity: intensity, oneTapEnabled: true,
      retouchByFace: oneTapRetouchValues(beautyScope, selectedFaceIndex, intensity)});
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
  const screenToImagePoint = useCallback((locationX: number, locationY: number) => {
    if (!image || !previewMapping) return null;
    const screenX = (locationX - cropPreview.width / 2 - editPanRef.current.x) / (editZoomRef.current * straightenScale);
    const photoHeight = cropPreview.height * editZoomRef.current;
    const photoTop = (cropPreview.height - photoHeight) / 2 + editPanRef.current.y;
    const mappedY = previewStretchEnabled && photoHeight > 0
      ? photoTop + sourceStretchY((locationY - photoTop) / photoHeight, stretchWindow) * photoHeight
      : locationY;
    const screenY = (mappedY - cropPreview.height / 2 - editPanRef.current.y) / (editZoomRef.current * straightenScale);
    const angle = -previewRotation * Math.PI / 180;
    const displayX = geometry.mirrored ? -screenX : screenX;
    const localX = displayX * Math.cos(angle) - screenY * Math.sin(angle);
    const localY = displayX * Math.sin(angle) + screenY * Math.cos(angle);
    const point = projectPerspectivePoint(inversePerspective, {
      x: localX + previewCanvasWidth / 2, y: localY + previewCanvasHeight / 2,
    });
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
    const visible = {
      x: Math.max(0, Math.min(image.width(), (point.x - previewMapping.offsetX) / previewMapping.scale)),
      y: Math.max(0, Math.min(image.height(), (point.y - previewMapping.offsetY) / previewMapping.scale)),
    };
    const source = mapOutputPointToReshapeSource(visible, retouchSettings.faces, edit.warpStrokes);
    return {visible, source: {
      x: Math.max(0, Math.min(image.width(), source.x)),
      y: Math.max(0, Math.min(image.height(), source.y)),
    }};
  }, [previewStretchEnabled, stretchWindow, cropPreview.height, cropPreview.width, geometry.mirrored, previewRotation, straightenScale, inversePerspective, image, previewCanvasHeight, previewCanvasWidth, previewMapping, retouchSettings.faces, edit.warpStrokes]);
  const previewGesture = useMemo(() => {
    const clearDraft = () => {
      setBrushCursor(null);
      strokeStart.current = null;
      draftErasePoints.current = [];
      draftBrushRef.current = null;
      setDraftBrush(null);
      draftWarpRef.current = null;
      setDraftWarp(null);
    };
    const getPinch = (touches: ReadonlyArray<{pageX: number; pageY: number}>) => {
      const [first, second] = touches;
      return {
        distance: Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY),
        centerX: (first.pageX + second.pageX) / 2,
        centerY: (first.pageY + second.pageY) / 2,
      };
    };
    const beginPinch = (pinch: ReturnType<typeof getPinch>) => {
      if (!usedPinch.current) clearDraft();
      usedPinch.current = true;
      pinchStart.current = {...pinch, scale: editZoomRef.current,
        panX: editPanRef.current.x, panY: editPanRef.current.y};
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: event => {
        usedPinch.current = false;
        pinchStart.current.distance = 0;
        dragStart.current = editPanRef.current;
        clearDraft();
        const touches = event.nativeEvent.touches;
        if (touches.length >= 2) {beginPinch(getPinch(touches)); return;}
        if (!retouchActive) return;
        const touch = screenToImagePoint(event.nativeEvent.locationX, event.nativeEvent.locationY);
        const point = touch?.source ?? null;
        strokeStart.current = point;
        if (point && retouchTool === 'eraser') draftErasePoints.current = [point];
        const selectedBrush = brushTool(retouchTool);
        if (touch) setBrushCursor({x: event.nativeEvent.locationX, y: event.nativeEvent.locationY});
        if (point && selectedBrush && image) {
          const stroke = {tool: selectedBrush, points: [point], radius: image.width() * manualBrushSize, strength: manualStrength};
          draftBrushRef.current = stroke;
          setDraftBrush(stroke);
        }
      },
      onPanResponderStart: event => {
        const touches = event.nativeEvent.touches;
        if (touches.length >= 2 && pinchStart.current.distance <= 0) beginPinch(getPinch(touches));
      },
      onPanResponderMove: (event, gesture) => {
        const touches = event.nativeEvent.touches;
        if (touches.length >= 2) {
          const pinch = getPinch(touches);
          if (pinchStart.current.distance <= 0) beginPinch(pinch);
          const start = pinchStart.current;
          const nextZoom = zoomFromPinch(start.scale, start.distance, pinch.distance, maxEditZoom);
          setEditZoom(nextZoom);
          setEditPan(clampEditorPan(start.panX + pinch.centerX - start.centerX,
            start.panY + pinch.centerY - start.centerY, nextZoom, cropPreview.width, cropPreview.height, maxEditZoom));
          return;
        }
        if (usedPinch.current) return;
        if (!retouchActive) {
          if (editZoomRef.current <= 1) return;
          setEditPan(clampEditorPan(dragStart.current.x + gesture.dx, dragStart.current.y + gesture.dy,
            editZoomRef.current, cropPreview.width, cropPreview.height, maxEditZoom));
          return;
        }
        const touch = screenToImagePoint(event.nativeEvent.locationX, event.nativeEvent.locationY);
        const point = touch?.source ?? null;
        setBrushCursor(touch ? {x: event.nativeEvent.locationX, y: event.nativeEvent.locationY} : null);
        if (point && retouchTool === 'eraser') draftErasePoints.current.push(point);
        const selectedWarp = warpTool(retouchTool);
        if (selectedWarp && strokeStart.current && image && previewMapping) {
          const end = (perspectiveVertical || perspectiveHorizontal) && point ? point
            : warpEndFromDrag(strokeStart.current, gesture.dx, gesture.dy, previewMapping.scale, editZoomRef.current * straightenScale, previewRotation, geometry.mirrored);
          const radius = Math.max(image.width() * manualBrushSize * 1.8, 36 / (previewMapping.scale * editZoomRef.current));
          const next = makeWarpStroke(selectedWarp, strokeStart.current, end, radius, manualStrength);
          draftWarpRef.current = next; setDraftWarp(next);
        }
        if (point && draftBrushRef.current) {
          const next = appendBrushPoint(draftBrushRef.current, point);
          if (next !== draftBrushRef.current) {
            draftBrushRef.current = next;
            setDraftBrush(next);
          }
        }
      },
      onPanResponderEnd: event => {
        if (event.nativeEvent.touches.length < 2) pinchStart.current.distance = 0;
      },
      onPanResponderRelease: (event, gesture) => {
        pinchStart.current.distance = 0;
        if (!retouchActive || usedPinch.current) {clearDraft(); return;}
        setBrushCursor(null);
        setDraftWarp(null);
        const end = screenToImagePoint(event.nativeEvent.locationX, event.nativeEvent.locationY)?.source;
        const selectedWarp = warpTool(retouchTool);
        const completedBrush = draftBrushRef.current;
        if (completedBrush) {
          commit({...edit, brushStrokes: [...edit.brushStrokes, completedBrush]});
        }
        else if (strokeStart.current && selectedWarp && image && previewMapping) {
          const dragEnd = (perspectiveVertical || perspectiveHorizontal) && end ? end
            : warpEndFromDrag(strokeStart.current, gesture.dx, gesture.dy, previewMapping.scale, editZoomRef.current * straightenScale, previewRotation, geometry.mirrored);
          const stroke = draftWarpRef.current ?? makeWarpStroke(selectedWarp, strokeStart.current, dragEnd, Math.max(image.width() * manualBrushSize * 1.8, 36 / (previewMapping.scale * editZoomRef.current)), manualStrength);
          if (selectedWarp === 'largeEyes' || selectedWarp === 'smallNose' || Math.hypot(stroke.dx, stroke.dy) > 0) commit({...edit, warpStrokes: [...edit.warpStrokes, stroke]});
        }
        else if (retouchTool === 'eraser' && draftErasePoints.current.length && image) {
          const manualEdits = {brushStrokes: edit.brushStrokes, healSpots: edit.healSpots, warpStrokes: edit.warpStrokes};
          const erased = eraseManualRetouch(manualEdits, draftErasePoints.current, image.width() * manualBrushSize);
          if (erased !== manualEdits) commit({...edit, ...erased});
        }
        else if (end && retouchTool === 'heal' && image) {
          if (pickingHealSource || !healSource) {
            const radius = image.width() * healBrushSize;
            setHealSource({x: Math.max(radius, Math.min(image.width() - radius, end.x)), y: Math.max(radius, Math.min(image.height() - radius, end.y))});
            setPickingHealSource(false);
          }
          else commit({...edit, healSpots: [...edit.healSpots, {...end, sourceX: healSource.x, sourceY: healSource.y, radius: image.width() * healBrushSize, strength: manualStrength}]});
        }
        draftBrushRef.current = null; setDraftBrush(null); strokeStart.current = null;
      },
      onPanResponderTerminate: () => {pinchStart.current.distance = 0; clearDraft();},
      onPanResponderTerminationRequest: () => false,
    });
  }, [maxEditZoom, commit, cropPreview.height, cropPreview.width, edit, geometry.mirrored, previewRotation, straightenScale, perspectiveVertical, perspectiveHorizontal, healBrushSize, healSource, image, manualBrushSize, manualStrength, pickingHealSource, previewMapping, retouchActive, retouchTool, screenToImagePoint]);
  const resetEdits = () => Alert.alert('重設編輯', '將移除目前的修圖效果，可使用復原還原。', [
    {text: '取消', style: 'cancel'}, {text: '重設', style: 'destructive', onPress: () => {commit(initialState); setMoreVisible(false);}},
  ]);
  const historyAction = (label: string, Icon: LucideIcon, action: () => void, disabled = false) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} hitSlop={4} onPress={action} style={({pressed}) => [styles.historyButton, pressed && styles.pressed, disabled && styles.disabled]}><Icon size={19} color={colors.text} strokeWidth={1.8} /></Pressable>;
  const button = (label: string, onPress: () => void, selected = false, disabled = false) => <Pressable accessibilityRole="button" accessibilityState={{selected, disabled}} disabled={disabled} onPress={onPress} style={({pressed}) => [styles.button, selected && styles.selected, pressed && styles.pressed, disabled && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></Pressable>;
  const editorTab = (label: string, Icon: LucideIcon, onPress: () => void, selected: boolean, sectionTab = false) => (
    <Pressable accessibilityRole={sectionTab ? 'tab' : 'button'} accessibilityLabel={label} accessibilityState={{selected}}
      onPress={() => {
        setEditorToolLabel('');
        onPress();
      }} style={({pressed}) => [styles.editorTab, selected && styles.activeTab, pressed && styles.toolPressed]}>
      <Icon size={20} color={selected ? colors.primarySoft : colors.textSecondary} strokeWidth={1.8} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}
        style={[styles.editorTabLabel, selected && styles.editorTabLabelActive]}>{label}</Text>
      {sectionTab && label === '調整' && Object.values(previewAdjustments).some(value => Math.round(value * 100) !== 0) &&
        <View pointerEvents="none" style={styles.adjustedDot} />}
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
  const historyControls = <View style={styles.historyActions}>
    {historyAction('復原', Undo2, undo, !undoStack.length || !!colorDraft || geometryDraft !== null)}
    {historyAction('重做', Redo2, redo, !redoStack.length || !!colorDraft || geometryDraft !== null)}

  </View>;
  const moreAction = historyAction(moreVisible ? '收合更多' : '更多編輯操作', Ellipsis, () => setMoreVisible(value => !value));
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
  const brushWidth = (image?.width() ?? 0) * activeBrushSize * (previewMapping?.scale ?? 0) * editZoom;
  const cursorRadius = (warpTool(retouchTool) ? Math.max(36, brushWidth * 1.8) : brushWidth) * straightenScale;
  const showCursor = retouchActive && !comparing && !!image && cursorRadius > 0;
  useEffect(() => {
    setSizingBrush(false);
    setBrushCursor(null);
  }, [retouchActive, retouchSettingsOpen, retouchTool, cropPreview.width, cropPreview.height]);
  const brushSizePixels = image ? Math.round(image.width() * activeBrushSize) : 0;
  const manualToolPanel = <View style={styles.healPanel}>
    <View style={styles.sliderLabelRow}>
      <Text style={styles.sliderLabel}>{retouchTool === 'slimFace' ? '從臉頰邊緣往內推，直接收窄輪廓' : retouchTool === 'chin' ? '從下巴位置向下或向內推拉' : retouchTool === 'largeEyes' ? '點按眼睛中心，直接放大局部' : retouchTool === 'smallNose' ? '點按鼻翼，直接縮小局部' : retouchTool === 'eraser' ? '擦除指定範圍效果' : retouchTool === 'heal' ? pickingHealSource || !healSource ? '先點乾淨皮膚取樣' : '再點瑕疵修復；可重選取樣點' : '單指塗抹效果，雙指縮放移動'}</Text>
    </View>
    {retouchTool === 'heal' && <View style={styles.healActions}>{button('重新取樣', () => setPickingHealSource(true), pickingHealSource)}<Text style={styles.sliderLabel}>{healSource && !pickingHealSource ? '已選取乾淨皮膚' : '尚未選取來源'}</Text></View>}
    {warpTool(retouchTool) && edit.warpStrokes.length >= MAX_MANUAL_WARPS && <Text style={styles.sliderLabel}>已自動分批合成 {Math.ceil(edit.warpStrokes.length / MAX_MANUAL_WARPS)} 層，仍可繼續推拉與復原。</Text>}
    <View style={styles.healActions}>{button('小筆刷', () => {setManualBrushSize(.02); setHealBrushSize(.018);}, manualBrushSize === .02)}{button('中筆刷', () => {setManualBrushSize(.035); setHealBrushSize(.028);}, manualBrushSize === .035)}{button('大筆刷', () => {setManualBrushSize(.055); setHealBrushSize(.042);}, manualBrushSize === .055)}{retouchTool !== 'eraser' && button(`清除 ${activeManualCount}`, clearActiveTool, false, !activeManualCount)}</View>
    <View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>筆刷大小</Text><Text style={styles.sliderValue}>{brushSizePixels} px</Text></View>
    <View accessibilityRole="adjustable" accessibilityLabel="筆刷大小" accessibilityValue={{min: 1, max: image ? Math.round(image.width() * .075) : 100, now: brushSizePixels, text: `${brushSizePixels} px`}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => {const next = Math.max(.012, Math.min(.075, activeBrushSize + (event.nativeEvent.actionName === 'increment' ? .005 : -.005))); if (retouchTool === 'heal') setHealBrushSize(next); else setManualBrushSize(next);}} onLayout={event => setBrushSizeBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => {setSizingBrush(true); updateBrushSize(event.nativeEvent.locationX);}}
        onResponderRelease={() => setSizingBrush(false)} onResponderTerminate={() => setSizingBrush(false)} onResponderMove={event => updateBrushSize(event.nativeEvent.locationX)} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${Math.max(0, Math.min(1, brushSizePercent)) * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${Math.max(0, Math.min(1, brushSizePercent)) * 100}%`}]} /></View>
    {retouchTool !== 'eraser' && <>
      <View style={styles.sliderLabelRow}><Text numberOfLines={1} adjustsFontSizeToFit style={styles.sliderLabel}>{retouchTool === 'smooth' ? '磨皮強度 · 調整後塗抹肌膚' : '效果強度'}</Text><Text style={styles.sliderValue}>{Math.round(manualStrength * 100)}%</Text></View>
      <View accessibilityRole="adjustable" accessibilityLabel="筆刷強度" accessibilityValue={{min: 10, max: 100, now: Math.round(manualStrength * 100)}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => setManualStrength(value => Math.max(.1, Math.min(1, value + (event.nativeEvent.actionName === 'increment' ? .1 : -.1))))} onLayout={event => setManualBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => updateManualStrength(event.nativeEvent.locationX)} onResponderMove={event => updateManualStrength(event.nativeEvent.locationX)} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${manualStrength * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${manualStrength * 100}%`}]} /></View>
    </>}
  </View>;

  useEffect(() => {
    let active = true;
    setFaceAnalysis('detecting');
    try {
      const faces = faceDetector.detectFaces(`file://${path}`);
      if (active) {
        setRetouchFaces(faces.map(face => ({bounds: {...face.bounds}, yawAngle: face.yawAngle, eyes: [face.landmarks?.LEFT_EYE, face.landmarks?.RIGHT_EYE].filter((point): point is {x: number; y: number} => Boolean(point)), contours: face.contours ? {...face.contours} : {}})));
        setSelectedFaceIndex(0);
        setFaceAnalysis(faces.length ? 'ready' : 'empty');
      }
    } catch {
      if (active) {
        setRetouchFaces([]);
        setFaceAnalysis('error');
      }
    }
    return () => {active = false;};
  }, [faceDetector, path]);

  const bottomInset = Math.max(insets.bottom, 10);
  const toggleLabel = toolsExpanded ? '收合工具面板' : '展開工具面板';
  const toolsToggle = <Pressable accessibilityRole="button" accessibilityLabel={toggleLabel}
    accessibilityState={{expanded: toolsExpanded}} onPress={toggleTools}
    style={styles.toolsToggle}>
    {toolsExpanded ? <ChevronDown size={18} color={colors.text} /> : <ChevronUp size={18} color={colors.text} />}
  </Pressable>;

  const previewPane = <>
    <View onLayout={({nativeEvent: {layout}}) => {
      setPreviewHeight(Math.max(1, layout.height));
    }} style={[styles.preview, {minHeight: previewMinimum}]}>
    <View style={[styles.cropPreview, {width: cropPreview.width, height: cropPreview.height}]}>
    <Canvas ref={photoCanvas} style={StyleSheet.absoluteFill}>
      {/* Apply the image filter in device pixels while keeping photo geometry in layout points. */}
      <FilmLayer film={comparing ? undefined : film} width={cropPreview.width * editZoom} height={stretchHeight}
        x={(cropPreview.width * (1 - editZoom)) / 2 + clampedPan.x} y={stretchTop}>
      <Group transform={stretchLayer ? [{scale: 1 / previewPixelRatio}] : undefined}>
      <Group layer={stretchLayer}>
      <Group transform={stretchLayer ? [{scale: previewPixelRatio}] : undefined}>
      <Group transform={previewPlacement}>
        <Group origin={previewOrigin} transform={previewTransform}>
      <Group matrix={previewPerspective}>
      <ReshapeLayerStack screenScale={editZoom * PixelRatio.get()} uniforms={comparing ? [] : previewReshapeUniforms}>
      {image && <SkiaImage image={image} {...imageBounds} fit="fill">
        <ColorMatrix matrix={comparing ? identity : matrix} />
      </SkiaImage>}
      {image && !comparing && previewFaceEffects.map((effect, faceIndex) => <React.Fragment key={`face-effect-${faceIndex}`}>
        {(effect.values.smoothing > 0 || effect.values.whitening > 0 || effect.values.rosy > 0) && <Group clip={effect.clip}>
          <Mask mask={effect.feather ? <Path path={effect.feather.inset} color="white"><BlurMask blur={effect.feather.sigma} /></Path> : <Rect x={0} y={0} width={previewCanvasWidth} height={previewCanvasHeight} color="white" />}>
            {effect.values.smoothing > 0 && skinSmoothingEffect && <Group><Rect x={0} y={0} width={previewCanvasWidth} height={previewCanvasHeight}><Shader source={skinSmoothingEffect} uniforms={skinSmoothingUniforms(...automaticSmoothingParameters(smoothingBlurRadius(image.width(), effect.values.smoothing) * previewMapping!.scale, effect.values.smoothing))}><ImageShader image={image} {...imageBounds} fit="fill" tx="clamp" ty="clamp" sampling={{filter: FilterMode.Linear, mipmap: MipmapMode.None}} /></Shader><ColorMatrix matrix={matrix} /></Rect></Group>}
            {effect.values.whitening > 0 && <Group opacity={Math.min(.65, effect.values.whitening * .65)}><SkiaImage image={image} {...imageBounds} fit="fill"><ColorMatrix matrix={effect.whiteningMatrix} /></SkiaImage></Group>}
            {effect.values.rosy > 0 && <Group opacity={Math.min(.62, effect.values.rosy * .62)}><SkiaImage image={image} {...imageBounds} fit="fill"><ColorMatrix matrix={effect.rosyMatrix} /></SkiaImage></Group>}
          </Mask>
        </Group>}
        {effect.values.darkCircle > 0 && effect.underEyes.map(({clip, opacity}, index) => <Group key={`dark-${index}`} clip={clip} opacity={opacity}><SkiaImage image={image} {...imageBounds} fit="fill"><ColorMatrix matrix={effect.darkCircleMatrix} /></SkiaImage></Group>)}
        {effect.eyeHighlight && <Group clip={effect.eyeHighlight} opacity={Math.min(.7, effect.values.brightEyes * .7)}><SkiaImage image={image} {...imageBounds} fit="fill"><ColorMatrix matrix={effect.brightEyesMatrix} /></SkiaImage></Group>}
        {effect.toothHighlight && <Group clip={effect.toothHighlight} opacity={Math.min(.55, effect.values.teethWhitening * .55)}><SkiaImage image={image} {...imageBounds} fit="fill"><ColorMatrix matrix={effect.teethMatrix} /></SkiaImage></Group>}
      </React.Fragment>)}
      {image && !comparing && previewBrushStrokes.map(({stroke, paths, matrix: strokeMatrix}, index) => paths.map((strokePath, layerIndex) => stroke.tool === 'smoothing' && skinSmoothingEffect ? <Group key={`brush-${index}-${layerIndex}`} clip={strokePath} opacity={featherLayerOpacity(BRUSH_FEATHER_LAYERS[layerIndex].opacity, layerIndex, BRUSH_FEATHER_LAYERS.length, edit.feather)}><Rect x={0} y={0} width={previewCanvasWidth} height={previewCanvasHeight}><Shader source={skinSmoothingEffect} uniforms={skinSmoothingUniforms(smoothingBlurRadius(image.width(), stroke.strength) * previewMapping!.scale, stroke.strength)}><ImageShader image={image} {...imageBounds} fit="fill" tx="clamp" ty="clamp" sampling={{filter: FilterMode.Linear, mipmap: MipmapMode.None}} /></Shader><ColorMatrix matrix={matrix} /></Rect></Group> : <Group key={`brush-${index}-${layerIndex}`} clip={strokePath} opacity={Math.min(.78, stroke.strength * .78) * featherLayerOpacity(BRUSH_FEATHER_LAYERS[layerIndex].opacity, layerIndex, BRUSH_FEATHER_LAYERS.length, edit.feather)}><SkiaImage image={image} {...imageBounds} fit="fill"><ColorMatrix matrix={strokeMatrix} /></SkiaImage></Group>))}
      {image && !comparing && healSpotClips.map((clips, index) => {const spot = edit.healSpots[index]; const scale = previewMapping?.scale ?? 1; return clips.map(({clip, opacity}, layerIndex) => <Group key={`heal-${index}-${layerIndex}`} clip={clip} opacity={opacity}><SkiaImage image={image} {...imageBounds} x={imageBounds.x + (spot.x - spot.sourceX) * scale} y={imageBounds.y + (spot.y - spot.sourceY) * scale} fit="fill"><ColorMatrix matrix={matrix} /></SkiaImage></Group>);})}
      {retouchActive && retouchTool === 'heal' && healSource && !comparing && previewMapping && <Circle cx={previewMapping.offsetX + healSource.x * previewMapping.scale} cy={previewMapping.offsetY + healSource.y * previewMapping.scale} r={6 / editZoom} style="stroke" strokeWidth={1.5 / editZoom} color="#D7B978" />}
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
              <Group matrix={previewPerspective}>
                <SkiaImage image={image} {...imageBounds} fit="fill"><ColorMatrix matrix={identity} /></SkiaImage>
              </Group>
            </Group>
          </Group>
        </Group>
        <Line p1={{x: splitViewportX, y: 0}} p2={{x: splitViewportX, y: cropPreview.height}} strokeWidth={3.5} color="rgba(0,0,0,.62)" />
        <Line p1={{x: splitViewportX, y: 0}} p2={{x: splitViewportX, y: cropPreview.height}} strokeWidth={2} color={colors.primarySoft} />
      </>}
    </Canvas>
    {showCursor && (brushCursor || sizingBrush) && <BrushRing
      point={brushCursor ?? {x: cropPreview.width / 2, y: cropPreview.height / 2}}
      radius={cursorRadius} color={cursorColor} />}
    {stretchToolOpen && image && <VerticalStretchGuides value={verticalStretch} edges={stretchWindow} height={cropPreview.height}
      onPreview={setStretchDraft} onCommit={commitStretch} />}
    {image && cropPositionOpen && <View accessibilityRole="adjustable"
      accessibilityLabel="自由裁切，單指拖曳位置，雙指縮放"
      accessibilityValue={{min: 100, max: 300, now: Math.round((geometry.cropZoom ?? 1) * 100)}}
      accessibilityActions={[{name: 'increment', label: '放大'}, {name: 'decrement', label: '縮小'}]}
      onAccessibilityAction={event => {
        const value = geometry.cropZoom ?? 1;
        const zoom = Math.max(1, Math.min(3, value + (event.nativeEvent.actionName === 'increment' ? .1 : -.1)));
        if (zoom !== value) commit({...edit, geometry: {...geometry, cropZoom: zoom}});
      }}
      style={[StyleSheet.absoluteFill, styles.cropGestureOverlay]} {...cropGesture.panHandlers} />}
    {image && !stretchToolOpen && !cropPositionOpen && <View accessibilityRole="adjustable" accessibilityLabel={retouchActive ? '手動修容畫布，單指使用工具，雙指縮放與移動' : '照片預覽'} accessibilityValue={{min: 100, max: Math.round(maxEditZoom * 100), now: Math.round(editZoom * 100), text: `${editZoom.toFixed(1)} 倍`}} accessibilityActions={[{name: 'increment', label: '放大'}, {name: 'decrement', label: '縮小'}]} onAccessibilityAction={event => setEditZoom(current => clampEditorZoom(current + (event.nativeEvent.actionName === 'increment' ? .5 : -.5), maxEditZoom))} style={StyleSheet.absoluteFill} {...previewGesture.panHandlers} />}
    {image && splitCompare && !comparing && !retouchActive && !stretchToolOpen &&
      !(toolsExpanded && section === 'crop') &&
      <CompareHandle width={cropPreview.width} height={cropPreview.height}
        position={splitPosition} onPosition={setSplitPosition} />}
    </View>
    {showCursor && brushCursor && <RetouchLoupe canvas={photoCanvas} point={brushCursor}
      photo={cropPreview} viewport={{width: viewportWidth, height: previewHeight}}
      radius={cursorRadius} color={cursorColor} />}
    </View>
    {(!retouchActive || splitCompare) && <CompareRow name={filters[filterIndex].name} strength={filterIndex === 0 ? 1 : previewStrength}
      enabled={splitCompare} position={splitPosition} onToggle={() => setSplitCompare(value => !value)}
      onPosition={setSplitPosition} />}
    <View style={styles.historyRow}>
      {historyControls}
      <OriginalCompareButton comparing={comparing} onChange={setComparing} />
      {moreAction}
      {toolsToggle}
    </View>
    {moreVisible && <View style={styles.moreActions}>
      {button('輸出設定', () => {
        setMoreVisible(false);
        setShowExportSettings(true);
      }, false, saving || sharing)}
      {button('重設全部', resetEdits, false, !!colorDraft)}
    </View>}
    <Modal visible={showExportSettings} transparent animationType="fade" onRequestClose={() => setShowExportSettings(false)}>
      <View style={[styles.exportBackdrop, {paddingBottom: insets.bottom + 16}]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => setShowExportSettings(false)} />
        <View accessibilityViewIsModal style={styles.exportSettings}>
          <Text accessibilityRole="header" style={styles.title}>輸出設定</Text>
          <ScrollView contentContainerStyle={styles.exportOptions}>
            <Text style={styles.buttonText}>輸出品質</Text>
            {([85, 95, 100] as const).map(quality => <View key={quality}>
              {button(quality === 85 ? '省空間' : quality === 95 ? '高品質' : '最高品質', () => setExportQuality(quality), exportQuality === quality)}
            </View>)}
            <Text style={styles.buttonText}>輸出尺寸</Text>
            {([2048, 4096, null] as const).map(dimension => <View key={dimension ?? 'original'}>
              {button(dimension ? `長邊 ${dimension}px` : '原始尺寸', () => setExportMaxDimension(dimension), exportMaxDimension === dimension)}
            </View>)}
            {button('保留拍攝資訊', () => {setPreserveMetadata(!preserveMetadata); setIncludeLocation(false);}, preserveMetadata)}
            {preserveMetadata && <>
              {button('包含拍攝位置', () => setIncludeLocation(!includeLocation), includeLocation)}
              <Text style={styles.retouchMessage}>分享照片時可能暴露 GPS 位置</Text>
            </>}
          </ScrollView>
          {button('完成', () => setShowExportSettings(false))}
        </View>
      </View>
    </Modal>
  </>;
  const toolPane = <>
    {toolsExpanded && <ScrollView key={section} style={splitLayout ? styles.sidePanel : styles.toolPanel}
      keyboardShouldPersistTaps="handled" nestedScrollEnabled>
    {section === 'filters' ? <View style={styles.filterTools}>
      <View style={styles.filterHeader}>
        <ScrollView horizontal style={styles.filterCategoryScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>{categories.map(item => <Pressable key={item} accessibilityRole="tab" accessibilityState={{selected: category === item}} onPress={() => setCategory(item)} style={[styles.category, category === item && styles.selected]}><Text style={styles.buttonText}>{item}</Text></Pressable>)}</ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="濾鏡強度"
          accessibilityState={{expanded: filterStrengthOpen && filterIndex !== 0, disabled: filterIndex === 0}}
          accessibilityValue={filterIndex === 0 ? undefined : {text: `${Math.round(previewStrength * 100)}%`}}
          disabled={filterIndex === 0}
          onPress={() => {
            setFilterStrengthOpen(value => !value);
            setEditorToolLabel('');
          }}
          style={[styles.filterStrengthButton, filterStrengthOpen && filterIndex !== 0 && styles.selected, filterIndex === 0 && styles.disabled]}>
          <SlidersHorizontal size={16} color={colors.text} />
          {filterIndex !== 0 && <Text maxFontSizeMultiplier={1.25} style={styles.strengthPercent}>{Math.round(previewStrength * 100)}%</Text>}
        </Pressable>
      </View>
      <FilterStrip category={category} image={image} selectedIndex={filterIndex} strength={previewStrength}
        adjustments={adjustments} disabled={!!colorDraft} onSelect={index => {
          rememberFilter(filters[index].name);
          if (index !== filterIndex) commit({...edit, filterIndex: index, strength: filterStrengthFor(index, strength)});
        }} />
      {filterStrengthOpen && filterIndex !== 0 && <View style={styles.strengthControl}>
        <View style={styles.sliderLabelRow}>
          <Text style={styles.sliderLabel}>濾鏡強度</Text>
          <Text style={styles.sliderValue}>{Math.round(previewStrength * 100)}%</Text>
        </View>
        <ColorSlider label="濾鏡強度" disabled={filterIndex === 0} value={previewStrength}
          onPreview={value => setColorDraft(value === null ? null : {target: 'strength', value})}
          onCommit={value => {
            rememberStrength(filterIndex, value);
            if (value !== strength) commit({...edit, strength: value});
          }} />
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
        {!faceReshapeEffect && <Text accessibilityRole="alert" style={styles.retouchWarning}>此裝置無法建立五官變形效果，其他修容工具仍可正常使用。</Text>}
        <View style={styles.healActions}>{[.6, 1, 1.2].map(value => button(
          value === .6 ? '輕柔美顏' : value === 1 ? '自然美顏' : '明亮美顏',
          () => applyBeautyPreset(value), edit.oneTapEnabled && edit.beautyIntensity === value, faceAnalysis !== 'ready',
        ))}</View>
        {retouchFaces.length > 1 && <View style={styles.retouchSlider}><Text style={styles.sliderLabel}>美顏範圍</Text><View style={styles.healActions}>{button('全部人臉', () => changeBeautyScope('all'), beautyScope === 'all')}{button(`目前：臉 ${selectedFaceIndex + 1}`, () => changeBeautyScope('selected'), beautyScope === 'selected')}</View></View>}
        <View style={styles.retouchSlider}><View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>自然程度</Text><Text style={styles.sliderValue}>{Math.round(edit.beautyIntensity * 100)}%</Text></View><View accessibilityRole="adjustable" accessibilityLabel="一鍵美顏自然程度" accessibilityValue={{min: 0, max: 150, now: Math.round(edit.beautyIntensity * 100)}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => {const intensity = Math.max(0, Math.min(1.5, edit.beautyIntensity + (event.nativeEvent.actionName === 'increment' ? .1 : -.1))); commit({...edit, beautyIntensity: intensity, retouchByFace: edit.oneTapEnabled ? oneTapRetouchValues(beautyScope, selectedFaceIndex, intensity) : edit.retouchByFace});}} onLayout={event => setBeautyBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => beginBeautyIntensity(event.nativeEvent.locationX)} onResponderMove={event => updateBeautyIntensity(event.nativeEvent.locationX)} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${edit.beautyIntensity / 1.5 * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${edit.beautyIntensity / 1.5 * 100}%`}]} /></View></View>
        <View style={styles.retouchSlider}><View style={styles.sliderLabelRow}><Text style={styles.sliderLabel}>筆刷羽化</Text><Text style={styles.sliderValue}>{Math.round(edit.feather * 100)}%</Text></View><View accessibilityRole="adjustable" accessibilityLabel="筆刷羽化" accessibilityValue={{min: 0, max: 100, now: Math.round(edit.feather * 100)}} accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]} onAccessibilityAction={event => commit({...edit, feather: Math.max(0, Math.min(1, edit.feather + (event.nativeEvent.actionName === 'increment' ? .05 : -.05)))})} onLayout={event => setFeatherBarWidth(Math.max(1, event.nativeEvent.layout.width))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => {setUndoStack(stack => appendEditorHistory(stack, edit)); setRedoStack([]); setEdit(current => ({...current, feather: Math.max(0, Math.min(1, event.nativeEvent.locationX / featherBarWidth))}));}} onResponderMove={event => setEdit(current => ({...current, feather: Math.max(0, Math.min(1, event.nativeEvent.locationX / featherBarWidth))}))} style={styles.strengthBar}><View pointerEvents="none" style={[styles.strengthFill, {width: `${edit.feather * 100}%`}]} /><View pointerEvents="none" style={[styles.strengthThumb, {left: `${edit.feather * 100}%`}]} /></View></View>
        {!faceReshapeEffect && <Text accessibilityRole="alert" style={styles.retouchWarning}>此裝置無法建立五官變形效果，其他修容工具仍可正常使用。</Text>}
        <Text style={styles.retouchMessage}>{faceAnalysis === 'detecting' ? '正在分析人臉輪廓與五官位置…' : faceAnalysis === 'ready' ? '手動工具依落點作用；一鍵美顏可選全部或目前人臉' : faceAnalysis === 'empty' ? '未定位人臉，可手動磨皮。請避開五官。' : '人臉分析失敗，仍可手動磨皮。請避開五官。'}</Text>
        {retouchFaces.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faceSelector}>{retouchFaces.map((_, index) => button(`臉 ${index + 1}`, () => selectRetouchFace(index), selectedFaceIndex === index))}</ScrollView>}
        {faceAnalysis === 'ready' && <Text style={styles.retouchStatus}>{(skinMaskForFace(retouchFaces[selectedFaceIndex])?.exclusions.length ?? 0) === 6 ? '✓ 臉型與五官定位完成' : '五官定位不完整，一鍵美顏會略過磨皮與膚色提亮。仍可手動磨皮。'}</Text>}
        <View style={styles.viewportControls}><View style={styles.viewportActions}>{button('1×', () => {setEditZoom(1); setEditPan({x: 0, y: 0});}, editZoom === 1)}{button('2×', () => setEditZoom(2), editZoom === 2)}{canInspectPixels ? button('100%', inspectFacePixels, editZoom === pixelZoom) : button('3×', () => setEditZoom(3), editZoom === 3)}</View></View>
      </View>}
    </View> : section === 'adjust' ? <View style={styles.adjustmentTools}>
      <EditorToolRail>
        {(Object.keys(adjustmentLabels) as AdjustmentKey[]).map(key => {
          const Icon = adjustmentIcons[key];
          const selected = adjustmentTool === key;
          const percent = Math.round(previewAdjustments[key] * 100);
          return <Pressable key={key} accessibilityRole="tab" accessibilityLabel={adjustmentLabels[key]}
            accessibilityState={{selected, disabled: !!colorDraft}} disabled={!!colorDraft}
            onPress={() => {setAdjustmentTool(key); setEditorToolLabel('');}}
            accessibilityValue={{text: percent + '%'}}
            style={({pressed}) => [styles.adjustmentOption, selected && styles.selected, pressed && styles.toolPressed]}>
            {percent !== 0
              ? <Text numberOfLines={1} adjustsFontSizeToFit style={styles.adjustedValue}>{percent > 0 ? '+' : ''}{percent}%</Text>
              : <Icon size={21} strokeWidth={1.8} color={selected ? colors.primarySoft : colors.textSecondary} />}
            <Text numberOfLines={1} adjustsFontSizeToFit
              style={[styles.editorTabLabel, selected && styles.editorTabLabelActive]}>{adjustmentLabels[key]}</Text>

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
          <Pressable accessibilityRole="button" accessibilityLabel={`重設${adjustmentLabels[adjustmentTool]}`}
            disabled={adjustments[adjustmentTool] === 0 || !!colorDraft}
            onPress={() => setAdjustment(adjustmentTool, 0)}
            style={[styles.sliderReset, adjustments[adjustmentTool] === 0 && styles.disabled]}>
            <Text style={styles.sliderResetText}>重設</Text>
          </Pressable>
        </View>
        <ColorSlider key={adjustmentTool} label={adjustmentLabels[adjustmentTool]} min={-1} value={previewAdjustments[adjustmentTool]}
          onPreview={value => setColorDraft(value === null ? null : {target: adjustmentTool, value})}
          onCommit={value => setAdjustment(adjustmentTool, value)} />
      </View>
    </View> : section === 'stretch' ? <VerticalStretchControls value={verticalStretch}
      onPreview={setStretchDraft} onCommit={commitStretch} /> : <View style={styles.cropTools}>
      <EditorToolRail>
        {editorTab('比例', Proportions, () => setCropMenu(menu => menu === 'aspect' ? null : 'aspect'), cropMenu === 'aspect')}
        {editorTab('翻轉／旋轉', FlipHorizontal2, () => setCropMenu(menu => menu === 'transform' ? null : 'transform'), cropMenu === 'transform')}
        {editorTab('轉正', RotateCw, () => setCropMenu(menu => menu === 'straighten' ? null : 'straighten'), cropMenu === 'straighten')}
        {editorTab('透視修正', ScanLine, () => setCropMenu(menu => menu === 'perspective' ? null : 'perspective'), cropMenu === 'perspective')}
        {editorTab('自由裁切', Focus, () => {
          setEditZoom(1);
          setEditPan({x: 0, y: 0});
          setCropMenu(menu => menu === 'position' ? null : 'position');
        }, cropMenu === 'position')}
      </EditorToolRail>
      {cropPositionOpen && <Text style={styles.sliderLabel}>單指拖曳位置 · 雙指縮放</Text>}
      {(cropMenu === 'straighten' || cropMenu === 'perspective') && (
        <ScrollView key={cropMenu} nestedScrollEnabled
          style={[styles.cropToolsScroll, {maxHeight: Math.min(156, Math.max(64, height * .24))}]}
          contentContainerStyle={styles.cropControls}>
          {cropMenu === 'straighten' ? <>
            <Text style={styles.sliderLabel}>轉正 {straighten.toFixed(1)}°</Text>
            <ColorSlider label="轉正" min={-1} value={straighten / 15}
              formatValue={value => `${(value * 15).toFixed(1)}°`}
              onPreview={value => setGeometryDraft(value === null ? null : {key: 'straighten', value: value * 15})}
              onCommit={value => {if (value * 15 !== (geometry.straighten ?? 0)) commit({...edit, geometry: {...geometry, straighten: value * 15}});}} />
          </> : ([
            {key: 'perspectiveVertical', label: '垂直透視', value: perspectiveVertical},
            {key: 'perspectiveHorizontal', label: '水平透視', value: perspectiveHorizontal},
          ] as const).map(({key, label, value}) => <View key={key}>
            <Text style={styles.sliderLabel}>{label} {Math.round(value * 100)}%</Text>
            <ColorSlider label={label} min={-1} value={value}
              onPreview={next => setGeometryDraft(next === null ? null : {key, value: next})}
              onCommit={next => {if (next !== (geometry[key] ?? 0)) commit({...edit, geometry: {...geometry, [key]: next}});}} />
          </View>)}
        </ScrollView>
      )}
      {cropMenu === 'straighten' && button('重設水平', () => commit({...edit, geometry: {...geometry, straighten: 0}}))}
      {cropMenu === 'perspective' && button('重設透視', () => commit({...edit, geometry: {...geometry, perspectiveVertical: 0, perspectiveHorizontal: 0}}))}
      {cropMenu === 'position' && button('重設裁切位置', () => commit({...edit, geometry: {...geometry, cropZoom: 1, cropOffsetX: 0, cropOffsetY: 0}}))}
      {cropMenu === 'aspect' && <EditorToolRail>
        {cropAspects.map(aspect => {
          const selected = geometry.cropAspect === aspect;
          const ratio = cropAspectRatio(aspect, rotatedSourceAspect);
          const label = aspect === 'original' ? '原始比例' : aspect;
          return <Pressable key={aspect} accessibilityRole="button" accessibilityLabel={label}
            accessibilityState={{selected}} style={[styles.optionIcon, selected && styles.selected]}
            onPress={() => {setEditorToolLabel(label); if (!selected) commit({...edit, geometry: {...geometry, cropAspect: aspect}});}}>
            <View style={[styles.aspectIcon, {width: 18 * Math.min(1, ratio), height: 18 / Math.max(1, ratio), borderColor: selected ? colors.primarySoft : colors.textSecondary}]} />
          </Pressable>;
        })}
      </EditorToolRail>}
      {cropMenu === 'transform' && <EditorToolRail>
        {editorTab('旋轉 90°', RotateCw, () => commit({...edit, geometry: {...geometry, rotation: ((geometry.rotation + 90) % 360) as PhotoGeometry['rotation']}}), false)}
        {editorTab('水平翻轉', FlipHorizontal2, () => commit({...edit, geometry: {...geometry, mirrored: !geometry.mirrored}}), geometry.mirrored)}
      </EditorToolRail>}
    </View>}
    </ScrollView>}
    {!!editorToolLabel && <Text numberOfLines={1} accessibilityLiveRegion="polite" style={styles.editorToolCaption}>{editorToolLabel}</Text>}
    <View accessibilityRole="tablist" style={styles.bottomTabs}>
      {editorTab('濾鏡', WandSparkles, () => setSection('filters'), section === 'filters', true)}
      {editorTab('修容', Sparkles, () => setSection('retouch'), section === 'retouch', true)}
      {editorTab('調整', SlidersHorizontal, () => setSection('adjust'), section === 'adjust', true)}
      {editorTab('裁切', Crop, () => setSection('crop'), section === 'crop', true)}
      {editorTab('拉長', ArrowUpDown, openStretch, section === 'stretch', true)}
    </View>
    <View style={[styles.panelSafeArea, {height: bottomInset}]} />
  </>;

  const submit = async (action: Props['onSave']) => {
    if (closed.current || submitting.current || saving || sharing || discardPromptOpen.current) return;
    submitting.current = true;
    setPreparing(true);
    try {
      // A failed recovery copy must not prevent saving the working image.
      await persist().catch(() => undefined);
      if (!closed.current) await action(matrix, geometry, retouchSettings, {...exportOptions, film});
    } finally {
      submitting.current = false;
      if (!closed.current) setPreparing(false);
    }
  };
  return <View style={[styles.container, {paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right}]}>
    {(preparing || saving || sharing) && <Modal transparent visible onRequestClose={() => {
      if ((saving || sharing) && exportProgress < 1) onCancelExport?.();
    }}>
      <View style={styles.exportBackdrop}><View style={styles.exportSettings}>
        <Text style={styles.title}>正在輸出照片 · {Math.round((saving || sharing ? exportProgress : 0) * 100)}%</Text>
        <View accessibilityRole="progressbar" accessibilityValue={{min: 0, max: 100, now: Math.round((saving || sharing ? exportProgress : 0) * 100)}} style={styles.strengthBar}>
          <View style={[styles.strengthFill, {width: `${(saving || sharing ? exportProgress : 0) * 100}%`}]} />
        </View>
        {(saving || sharing) && onCancelExport && exportProgress < 1 && button('取消輸出', onCancelExport)}
      </View></View>
    </Modal>}
    <EditorHeader trialPanel={trialPanel} backLabel={importedPhoto ? '返回相機' : '重拍'} saveLabel={importedPhoto ? '另存副本' : '儲存'}
      saving={saving} sharing={sharing} disabled={!image || !!colorDraft || !!stretchDraft || geometryDraft !== null}
      onBack={requestDiscard} onShare={() => submit(onShare)}
      onSave={() => submit(onSave)} />
    {splitLayout ? <View style={styles.columns}>
      <View style={{width: viewportWidth, paddingBottom: insets.bottom}}>{previewPane}</View>
      <View style={styles.sidePanel}>{toolPane}</View>
    </View> : <>{previewPane}{toolPane}</>}
  </View>;
}

const styles = StyleSheet.create({
  pressed: {opacity: .65},
  historyRow: {minHeight: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  historyActions: {flexDirection: 'row', gap: 6},
  historyButton: {width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,.055)', alignItems: 'center', justifyContent: 'center'},
  moreActions: {flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingHorizontal: 14},
  exportBackdrop: {flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.55)', paddingHorizontal: 16},
  exportSettings: {maxHeight: '85%', gap: 12, padding: 16, borderRadius: 16, backgroundColor: colors.surface},
  exportOptions: {gap: 8},
  container: {flex: 1, backgroundColor: colors.background},
  preview: {flex: 1, minHeight: 100, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background},
  cropGestureOverlay: {borderWidth: 1, borderColor: colors.primarySoft},
  cropPreview: {overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderRadius: radii.large, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: '#000', shadowColor: '#000', shadowOpacity: .12, shadowRadius: 8, elevation: 2},
  title: {flexShrink: 1, color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center'},
  button: {minHeight: 40, justifyContent: 'center', backgroundColor: colors.card, borderRadius: radii.medium, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: 'transparent'},
  buttonText: {color: colors.text, fontSize: 12, fontWeight: '600'},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  disabled: {opacity: .4},
  filterHeader: {flexDirection: 'row', alignItems: 'center', paddingRight: 8},
  filterCategoryScroll: {flex: 1},
  strengthPercent: {fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'], color: colors.primarySoft},
  filterStrengthButton: {minWidth: 44, minHeight: 44, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.border},
  categories: {flexGrow: 1, gap: 6, paddingHorizontal: 8, paddingVertical: 3},
  category: {flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: 'transparent'},
  filterTools: {flexShrink: 0},
  adjustmentOption: {minWidth: 44, minHeight: 52, gap: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 10},
  adjustmentTools: {gap: 4, paddingBottom: 4},
  adjustmentCard: {paddingHorizontal: 12, paddingTop: 4, gap: 2, borderRadius: 14, backgroundColor: '#202830'},
  adjustmentName: {flexShrink: 1, color: colors.primarySoft, fontWeight: '700'},
  fineTune: {flexDirection: 'row', alignItems: 'center'},
  stepSymbol: {color: colors.primarySoft, fontSize: 21},
  adjustValue: {minWidth: 46, color: '#fff', textAlign: 'center', fontSize: 12, fontVariant: ['tabular-nums']},
  optionIcon: {minWidth: 44, paddingHorizontal: 8, minHeight: 48, borderWidth: 1, borderColor: 'transparent', borderRadius: radii.medium, alignItems: 'center', justifyContent: 'center', gap: 4},
  aspectIcon: {borderWidth: 1.5, borderRadius: 2},
  strengthControl: {paddingHorizontal: 18, paddingTop: 6},
  strengthBar: {height: 44, justifyContent: 'center', borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.025)'},
  strengthFill: {position: 'absolute', left: 0, height: 5, borderRadius: 3, backgroundColor: '#D7B978'},
  strengthThumb: {position: 'absolute', marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFF0CF', borderWidth: 2, borderColor: '#9A7B42', shadowColor: '#D7B978', shadowOpacity: .5, shadowRadius: 5, elevation: 4},
  cropTools: {paddingBottom: 8},
  cropToolsScroll: {flexGrow: 0},
  cropControls: {paddingHorizontal: 12, gap: 4},
  retouchTools: {flexShrink: 0, backgroundColor: colors.surface},
  retouchToolbar: {flexDirection: 'row', alignItems: 'center', paddingLeft: 8, borderTopWidth: 1, borderColor: colors.border},
  retouchToolScroll: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 56},
  retouchToolsContent: {paddingVertical: 8, gap: 8},
  healShortcut: {minHeight: 44, alignItems: 'center', justifyContent: 'center'},
  retouchMessage: {color: '#AAB2B9', fontSize: 12, paddingHorizontal: 16},
  retouchOptions: {gap: 8, paddingHorizontal: 14},
  faceSelector: {gap: 8, paddingHorizontal: 14},
  retouchStatus: {color: '#D7B978', fontSize: 12, paddingHorizontal: 16},
  viewportControls: {marginHorizontal: 12, paddingHorizontal: 11, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 13, backgroundColor: 'rgba(255,255,255,.035)'},
  viewportActions: {flexDirection: 'row', gap: 6},
  retouchSettingsButton: {width: 60},
  retouchToolCard: {minWidth: 44, minHeight: 52, gap: 3, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  retouchToolCardActive: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  retouchToolName: {color: colors.text, fontSize: 13, fontWeight: '800'},
  retouchSlider: {marginHorizontal: 12, paddingHorizontal: 12, paddingVertical: 7, gap: 2, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.035)'},
  healPanel: {marginHorizontal: 12, padding: 13, gap: 6, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(215,185,120,.22)', backgroundColor: colors.primaryMuted},
  healActions: {flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 3},
  sliderLabelRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  sliderLabel: {flexShrink: 1, color: '#E8ECEF', fontSize: 12, fontWeight: '600'},
  sliderValue: {color: '#FFF0CF', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums']},
  sliderReset: {minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8},
  sliderResetText: {color: colors.primarySoft, fontSize: 13, fontWeight: '700'},
  retouchHint: {color: '#727C84', fontSize: 12, paddingHorizontal: 16, paddingTop: 2},
  retouchWarning: {color: '#E8A0A0', fontSize: 12, lineHeight: 16, paddingHorizontal: 16},
  toolsToggle: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  columns: {flex: 1, flexDirection: 'row'},
  sidePanel: {flex: 1, minHeight: 0, backgroundColor: colors.surface},
  toolPanel: {flexGrow: 0, flexShrink: 1, backgroundColor: colors.surface},
  panelSafeArea: {backgroundColor: colors.surface},
  editorToolCaption: {color: colors.primarySoft, textAlign: 'center', fontSize: 12, paddingVertical: 3},
  bottomTabs: {gap: 4,zIndex: 30, marginTop: 'auto', paddingTop: 8, paddingHorizontal: 8, flexDirection: 'row', borderTopWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface, borderTopLeftRadius: radii.large, borderTopRightRadius: radii.large, shadowColor: '#000', shadowOpacity: .12, shadowRadius: 8, elevation: 4},
  adjustedValue: {fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'], color: colors.primarySoft, lineHeight: 21},
  adjustedDot: {position: 'absolute', top: 5, right: 5, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary},
  activeTab: {backgroundColor: colors.primaryMuted},
  toolPressed: {opacity: 0.65},
  editorTab: {borderRadius: 16, flexGrow: 1, flexBasis: 44, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 3},
  editorTabLabel: {maxWidth: '100%', color: colors.textSecondary, fontSize: 12, fontWeight: '500'},
  editorTabLabelActive: {color: colors.primarySoft, fontWeight: '700'},
  editorIndicator: {position: 'absolute', bottom: 0, width: 26, height: 3, borderRadius: 2, backgroundColor: colors.primary},
});
