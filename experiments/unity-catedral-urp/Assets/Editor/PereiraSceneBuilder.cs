using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

/// <summary>
/// Rebuilds the whole experiment from data: URP settings, PBR materials, scene, lighting,
/// post-processing, captures and the benchmark player. Batch entry points:
///   -executeMethod PereiraSceneBuilder.BuildSceneAndCapture
///   -executeMethod PereiraSceneBuilder.BuildPlayer
/// </summary>
public static class PereiraSceneBuilder
{
    const string Fbx = "Assets/Models/Generated/pereira_catedral.fbx";
    const string TexRoot = "Assets/ThirdParty/PolyHaven/Textures";
    const string Hdri = "Assets/ThirdParty/PolyHaven/HDRI/kloofendal_48d_partly_cloudy_puresky_2k.hdr";
    const string SettingsDir = "Assets/Settings";
    const string MaterialDir = "Assets/Materials/Generated";
    const string ScenePath = "Assets/Scenes/CatedralPlaza.unity";
    const int CaptureWidth = 1920, CaptureHeight = 1080;

    struct TexSet { public string id; public float metres; public float tintMix; public float brightness; }

    // Texture set per material kind. metres = real-world size of one texture repeat (estimate).
    static readonly Dictionary<string, TexSet> Textured = new Dictionary<string, TexSet>
    {
        { "Brick", new TexSet { id = "red_brick_03", metres = 2.4f, tintMix = 0.45f, brightness = 1.25f } },
        { "Plaster", new TexSet { id = "plastered_wall_04", metres = 3.0f, tintMix = 1f, brightness = 1.35f } },
        { "Concrete", new TexSet { id = "concrete_wall_008", metres = 3.2f, tintMix = 1f, brightness = 1.4f } },
        { "Stone", new TexSet { id = "concrete_wall_008", metres = 2.2f, tintMix = 1f, brightness = 1.45f } },
        { "Curb", new TexSet { id = "concrete_wall_008", metres = 2.0f, tintMix = 1f, brightness = 1.4f } },
        { "Roof", new TexSet { id = "concrete_wall_008", metres = 4.0f, tintMix = 1f, brightness = 1.3f } },
        { "RoofTile", new TexSet { id = "roof_tiles_14", metres = 2.6f, tintMix = 0.5f, brightness = 1.2f } },
        { "Paving", new TexSet { id = "patterned_paving_02", metres = 3.0f, tintMix = 0.6f, brightness = 1.25f } },
        { "Sidewalk", new TexSet { id = "cobblestone_floor_08", metres = 2.6f, tintMix = 0.6f, brightness = 1.3f } },
        { "Cobble", new TexSet { id = "cobblestone_floor_08", metres = 2.0f, tintMix = 0.6f, brightness = 1.2f } },
        { "Asphalt", new TexSet { id = "asphalt_02", metres = 5.0f, tintMix = 0.35f, brightness = 1.15f } },
    };

    static readonly Dictionary<string, Material> Cache = new Dictionary<string, Material>();

    // ------------------------------------------------------------------ entry points
    [MenuItem("Pereira/Build Scene And Capture")]
    public static void BuildSceneAndCapture()
    {
        Run(() =>
        {
            BuildScene();
            Capture();
        });
    }

    [MenuItem("Pereira/Build Player")]
    public static void BuildPlayer()
    {
        Run(() =>
        {
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.defaultScreenWidth = CaptureWidth;
            PlayerSettings.defaultScreenHeight = CaptureHeight;
            PlayerSettings.resizableWindow = false;
            PlayerSettings.SplashScreen.show = false;
            PlayerSettings.runInBackground = true;
            var options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = "Build/PereiraCatedral.exe",
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.None,
            };
            var report = BuildPipeline.BuildPlayer(options);
            Debug.Log($"PEREIRA build result={report.summary.result} bytes={report.summary.totalSize} seconds={report.summary.totalTime.TotalSeconds:F0}");
            if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded) throw new Exception("Player build failed");
        });
    }

    static void Run(Action action)
    {
        try
        {
            action();
        }
        catch (Exception e)
        {
            Debug.LogError("PEREIRA FAILED: " + e);
            if (Application.isBatchMode) EditorApplication.Exit(1);
            throw;
        }
    }

    // ------------------------------------------------------------------ pipeline
    static void Set(SerializedObject so, string name, Action<SerializedProperty> apply)
    {
        var p = so.FindProperty(name);
        if (p == null) { Debug.LogWarning("PEREIRA missing property " + name + " on " + so.targetObject.GetType().Name); return; }
        apply(p);
    }

    static UniversalRenderPipelineAsset SetupPipeline()
    {
        Directory.CreateDirectory(SettingsDir);
        var rendererPath = SettingsDir + "/Pereira_Renderer.asset";
        var urpPath = SettingsDir + "/Pereira_URP.asset";
        AssetDatabase.DeleteAsset(urpPath);
        AssetDatabase.DeleteAsset(rendererPath);

        var rd = ScriptableObject.CreateInstance<UniversalRendererData>();
        AssetDatabase.CreateAsset(rd, rendererPath);
        ResourceReloader.TryReloadAllNullIn(rd, UniversalRenderPipelineAsset.packagePath);
        if (rd.postProcessData == null)
        {
            var m = typeof(PostProcessData).GetMethod("GetDefaultPostProcessData", BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public);
            if (m != null) rd.postProcessData = (PostProcessData)m.Invoke(null, null);
        }
        if (rd.postProcessData == null)
            rd.postProcessData = AssetDatabase.LoadAssetAtPath<PostProcessData>("Packages/com.unity.render-pipelines.universal/Runtime/Data/PostProcessData.asset");
        Debug.Log("PEREIRA postProcessData=" + (rd.postProcessData != null));

        // Screen-space ambient occlusion: contact shadows and ambient depth.
        var ssaoType = typeof(UniversalRendererData).Assembly.GetType("UnityEngine.Rendering.Universal.ScreenSpaceAmbientOcclusion");
        if (ssaoType != null)
        {
            var feature = (ScriptableRendererFeature)ScriptableObject.CreateInstance(ssaoType);
            feature.name = "ScreenSpaceAmbientOcclusion";
            AssetDatabase.AddObjectToAsset(feature, rd);
            rd.rendererFeatures.Add(feature);
            var fso = new SerializedObject(feature);
            Set(fso, "m_Settings.Intensity", p => p.floatValue = 2.4f);
            Set(fso, "m_Settings.Radius", p => p.floatValue = 0.9f);
            Set(fso, "m_Settings.Falloff", p => p.floatValue = 120f);
            Set(fso, "m_Settings.DirectLightingStrength", p => p.floatValue = 0.45f);
            Set(fso, "m_Settings.Downsample", p => p.boolValue = false);
            Set(fso, "m_Settings.AfterOpaque", p => p.boolValue = false);
            fso.ApplyModifiedPropertiesWithoutUndo();
            var rso = new SerializedObject(rd);
            var map = rso.FindProperty("m_RendererFeatureMap");
            if (map != null && AssetDatabase.TryGetGUIDAndLocalFileIdentifier(feature, out _, out long localId))
            {
                map.arraySize = rd.rendererFeatures.Count;
                map.GetArrayElementAtIndex(map.arraySize - 1).longValue = localId;
                rso.ApplyModifiedPropertiesWithoutUndo();
            }
            Debug.Log("PEREIRA SSAO feature added");
        }
        else Debug.LogWarning("PEREIRA SSAO type not found");
        EditorUtility.SetDirty(rd);

        var urp = UniversalRenderPipelineAsset.Create(rd);
        AssetDatabase.CreateAsset(urp, urpPath);
        var so = new SerializedObject(urp);
        Set(so, "m_SupportsHDR", p => p.boolValue = true);
        Set(so, "m_MSAA", p => p.intValue = 4);
        Set(so, "m_RenderScale", p => p.floatValue = 1f);
        Set(so, "m_RequireDepthTexture", p => p.boolValue = true);
        Set(so, "m_MainLightShadowsSupported", p => p.boolValue = true);
        Set(so, "m_MainLightShadowmapResolution", p => p.intValue = 4096);
        Set(so, "m_ShadowDistance", p => p.floatValue = 260f);
        Set(so, "m_ShadowCascadeCount", p => p.intValue = 4);
        Set(so, "m_Cascade4Split", p => p.vector3Value = new Vector3(0.06f, 0.18f, 0.45f));
        Set(so, "m_CascadeBorder", p => p.floatValue = 0.15f);
        Set(so, "m_ShadowDepthBias", p => p.floatValue = 0.6f);
        Set(so, "m_ShadowNormalBias", p => p.floatValue = 0.5f);
        Set(so, "m_SoftShadowsSupported", p => p.boolValue = true);
        Set(so, "m_SoftShadowQuality", p => p.intValue = 3);
        Set(so, "m_UseSRPBatcher", p => p.boolValue = true);
        so.ApplyModifiedPropertiesWithoutUndo();
        EditorUtility.SetDirty(urp);
        AssetDatabase.SaveAssets();

        GraphicsSettings.defaultRenderPipeline = urp;
        for (int i = 0; i < QualitySettings.names.Length; i++)
        {
            QualitySettings.SetQualityLevel(i, false);
            QualitySettings.renderPipeline = urp;
            QualitySettings.vSyncCount = 0;
            QualitySettings.anisotropicFiltering = AnisotropicFiltering.ForceEnable;
            QualitySettings.lodBias = 2f;
        }
        return urp;
    }

    // ------------------------------------------------------------------ textures
    static Texture2D LoadTex(string id, string suffix, bool normal, bool linear)
    {
        var path = $"{TexRoot}/{id}/{id}_{suffix}_2k.jpg";
        var importer = AssetImporter.GetAtPath(path) as TextureImporter;
        if (importer == null) { Debug.LogWarning("PEREIRA missing texture " + path); return null; }
        bool dirty = false;
        var wantType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
        if (importer.textureType != wantType) { importer.textureType = wantType; dirty = true; }
        if (!normal && importer.sRGBTexture == linear) { importer.sRGBTexture = !linear; dirty = true; }
        if (importer.anisoLevel != 8) { importer.anisoLevel = 8; dirty = true; }
        if (importer.maxTextureSize != 2048) { importer.maxTextureSize = 2048; dirty = true; }
        if (dirty) importer.SaveAndReimport();
        return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
    }

    /// <summary>Poly Haven ARM (AO, roughness, metallic) -> URP mask (R metallic, G occlusion, A smoothness).</summary>
    static Texture2D EnsureMask(string id)
    {
        var outPath = $"{MaterialDir}/{id}_mask.png";
        if (!File.Exists(outPath))
        {
            var armPath = $"{TexRoot}/{id}/{id}_arm_2k.jpg";
            var importer = AssetImporter.GetAtPath(armPath) as TextureImporter;
            if (importer == null) return null;
            importer.sRGBTexture = false;
            importer.isReadable = true;
            importer.maxTextureSize = 1024;
            importer.textureCompression = TextureImporterCompression.Uncompressed;
            importer.SaveAndReimport();
            var arm = AssetDatabase.LoadAssetAtPath<Texture2D>(armPath);
            var src = arm.GetPixels32();
            var dst = new Color32[src.Length];
            for (int i = 0; i < src.Length; i++)
                dst[i] = new Color32(src[i].b, src[i].r, 0, (byte)(255 - src[i].g));
            var mask = new Texture2D(arm.width, arm.height, TextureFormat.RGBA32, false, true);
            mask.SetPixels32(dst);
            mask.Apply();
            File.WriteAllBytes(outPath, mask.EncodeToPNG());
            UnityEngine.Object.DestroyImmediate(mask);
            AssetDatabase.ImportAsset(outPath);
            var mi = (TextureImporter)AssetImporter.GetAtPath(outPath);
            mi.sRGBTexture = false;
            mi.alphaSource = TextureImporterAlphaSource.FromInput;
            mi.anisoLevel = 4;
            mi.SaveAndReimport();
        }
        return AssetDatabase.LoadAssetAtPath<Texture2D>(outPath);
    }

    // ------------------------------------------------------------------ materials
    static Material GetMaterial(string name)
    {
        if (Cache.TryGetValue(name, out var cached)) return cached;
        var parts = name.Split('_');
        var kind = parts[0];
        Color tint = Color.gray;
        if (parts.Length > 1) ColorUtility.TryParseHtmlString("#" + parts[parts.Length - 1], out tint);

        var mat = new Material(Shader.Find("Universal Render Pipeline/Lit")) { name = name };
        float smooth = 0.25f, metallic = 0f;
        Color color = tint;

        if (Textured.TryGetValue(kind, out var set))
        {
            var mixed = Color.Lerp(Color.white, tint, set.tintMix) * set.brightness;
            color = new Color(Mathf.Min(mixed.r, 1.6f), Mathf.Min(mixed.g, 1.6f), Mathf.Min(mixed.b, 1.6f), 1f);
            var scale = Vector2.one / set.metres;
            var diff = LoadTex(set.id, "diff", false, false);
            var nor = LoadTex(set.id, "nor_gl", true, true);
            var mask = EnsureMask(set.id);
            if (diff != null) { mat.SetTexture("_BaseMap", diff); mat.SetTextureScale("_BaseMap", scale); }
            if (nor != null) { mat.SetTexture("_BumpMap", nor); mat.SetFloat("_BumpScale", 1.1f); mat.EnableKeyword("_NORMALMAP"); }
            if (mask != null)
            {
                mat.SetTexture("_MetallicGlossMap", mask);
                mat.EnableKeyword("_METALLICSPECGLOSSMAP");
                mat.SetTexture("_OcclusionMap", mask);
                mat.SetFloat("_OcclusionStrength", 1f);
                mat.EnableKeyword("_OCCLUSIONMAP");
            }
            smooth = kind == "Asphalt" ? 0.55f : 0.7f; // multiplies the mask's smoothness channel
            metallic = 1f;
        }
        else
        {
            switch (kind)
            {
                case "Glass": smooth = 0.93f; metallic = 0.35f; break;
                case "GlassLit": smooth = 0.8f; Emit(mat, tint * 0.55f); break;
                case "GlassStained": smooth = 0.85f; metallic = 0.2f; Emit(mat, tint * 0.25f); break;
                case "GlassRail": smooth = 0.95f; Transparent(mat); color = new Color(tint.r, tint.g, tint.b, 0.32f); mat.SetFloat("_Cull", 0f); break;
                case "Wood": smooth = 0.32f; break;
                case "Metal": smooth = 0.55f; metallic = 0.85f; break;
                case "Bronze": smooth = 0.6f; metallic = 1f; break;
                case "CarPaint": smooth = 0.88f; metallic = 0.25f; break;
                case "Paint": smooth = 0.4f; break;
                case "Rubber": smooth = 0.2f; break;
                case "Marking": smooth = 0.3f; break;
                case "Emissive": smooth = 0.6f; Emit(mat, tint * 2.6f); break;
                case "Leaf": case "Grass": case "Flower": smooth = 0.12f; break;
                case "Frond": smooth = 0.15f; mat.SetFloat("_Cull", 0f); break;
                case "Awning": case "Flag": smooth = 0.1f; mat.SetFloat("_Cull", 0f); break;
                case "Bark": case "Soil": case "Cloth": case "Hair": smooth = 0.08f; break;
                case "Skin": smooth = 0.3f; break;
            }
        }
        mat.SetColor("_BaseColor", color);
        mat.SetFloat("_Smoothness", smooth);
        mat.SetFloat("_Metallic", metallic);
        mat.enableInstancing = true;
        AssetDatabase.CreateAsset(mat, $"{MaterialDir}/{name}.mat");
        Cache[name] = mat;
        return mat;
    }

    static void Emit(Material mat, Color emission)
    {
        mat.EnableKeyword("_EMISSION");
        mat.SetColor("_EmissionColor", emission);
        mat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
    }

    static void Transparent(Material mat)
    {
        mat.SetFloat("_Surface", 1f);
        mat.SetFloat("_Blend", 0f);
        mat.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
        mat.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
        mat.SetFloat("_ZWrite", 0f);
        mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
        mat.SetOverrideTag("RenderType", "Transparent");
        mat.renderQueue = (int)RenderQueue.Transparent;
    }

    // ------------------------------------------------------------------ scene
    public static void BuildScene()
    {
        Cache.Clear();
        if (AssetDatabase.IsValidFolder(MaterialDir)) AssetDatabase.DeleteAsset(MaterialDir);
        Directory.CreateDirectory(MaterialDir);
        Directory.CreateDirectory("Assets/Scenes");
        AssetDatabase.Refresh();
        SetupPipeline();

        var modelImporter = (ModelImporter)AssetImporter.GetAtPath(Fbx);
        modelImporter.importCameras = false;
        modelImporter.importLights = false;
        modelImporter.animationType = ModelImporterAnimationType.None;
        modelImporter.importAnimation = false;
        modelImporter.importNormals = ModelImporterNormals.Import;
        modelImporter.importTangents = ModelImporterTangents.CalculateMikk;
        modelImporter.meshCompression = ModelImporterMeshCompression.Off;
        modelImporter.isReadable = false;
        modelImporter.materialImportMode = ModelImporterMaterialImportMode.ImportStandard;
        modelImporter.SaveAndReimport();

        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var root = (GameObject)PrefabUtility.InstantiatePrefab(AssetDatabase.LoadAssetAtPath<GameObject>(Fbx));
        root.name = "PereiraCatedral";

        long triangles = 0;
        int renderers = 0;
        foreach (var r in root.GetComponentsInChildren<MeshRenderer>())
        {
            r.sharedMaterials = r.sharedMaterials.Select(m => GetMaterial(m != null ? m.name : "Paint_808080")).ToArray();
            r.shadowCastingMode = ShadowCastingMode.On;
            r.gameObject.isStatic = true;
            var mesh = r.GetComponent<MeshFilter>().sharedMesh;
            for (int s = 0; s < mesh.subMeshCount; s++) triangles += mesh.GetIndexCount(s) / 3;
            renderers++;
        }
        AssetDatabase.SaveAssets();

        // viewpoints exported from Blender as CAM_/TGT_ empties
        var poses = new List<CameraRig.Pose>();
        foreach (Transform t in root.GetComponentsInChildren<Transform>())
        {
            if (!t.name.StartsWith("CAM_")) continue;
            var key = t.name.Substring(4);
            var target = root.GetComponentsInChildren<Transform>().FirstOrDefault(x => x.name == "TGT_" + key);
            if (target == null) continue;
            float fov = 60f;
            int at = key.LastIndexOf("_fov", StringComparison.Ordinal);
            string label = key;
            if (at >= 0) { float.TryParse(key.Substring(at + 4), NumberStyles.Float, CultureInfo.InvariantCulture, out fov); label = key.Substring(0, at); }
            poses.Add(new CameraRig.Pose { name = label, position = t.position, target = target.position, fieldOfView = fov });
        }
        poses = poses.OrderBy(p => p.name).ToList();
        Debug.Log($"PEREIRA poses={poses.Count} renderers={renderers} triangles={triangles} materials={Cache.Count}");

        // camera
        var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
        var cam = camGo.AddComponent<Camera>();
        cam.nearClipPlane = 0.15f;
        cam.farClipPlane = 1500f;
        cam.allowHDR = true;
        cam.allowMSAA = true;
        var camData = cam.GetUniversalAdditionalCameraData();
        camData.renderPostProcessing = true;
        camData.renderShadows = true;
        camData.requiresDepthTexture = true;
        var rig = camGo.AddComponent<CameraRig>();
        rig.poses = poses.ToArray();
        camGo.AddComponent<BenchmarkRunner>();
        if (rig.TryGet("07", out var oblique)) rig.Apply(cam, oblique);

        // sun: morning light from the east-south-east so the cathedral front is lit
        Vector3 west = Vector3.left, north = Vector3.forward;
        if (rig.TryGet("02", out var p02)) west = Vector3.ProjectOnPlane(p02.target - p02.position, Vector3.up).normalized;
        if (rig.TryGet("03", out var p03)) north = Vector3.ProjectOnPlane(p03.target - p03.position, Vector3.up).normalized;
        var travel = (west * 0.80f + north * 0.38f).normalized * Mathf.Cos(44f * Mathf.Deg2Rad) + Vector3.down * Mathf.Sin(44f * Mathf.Deg2Rad);
        var sunGo = new GameObject("Sun");
        var sun = sunGo.AddComponent<Light>();
        sun.type = LightType.Directional;
        sun.color = new Color(1f, 0.945f, 0.83f);
        sun.intensity = 1.55f;
        sun.shadows = LightShadows.Soft;
        sun.shadowStrength = 0.9f;
        sunGo.transform.rotation = Quaternion.LookRotation(travel);
        RenderSettings.sun = sun;

        // sky, ambient, reflections, atmosphere
        var hdr = AssetImporter.GetAtPath(Hdri) as TextureImporter;
        if (hdr != null)
        {
            hdr.textureShape = TextureImporterShape.TextureCube;
            hdr.maxTextureSize = 2048;
            hdr.mipmapEnabled = true;
            hdr.SaveAndReimport();
            var cube = AssetDatabase.LoadAssetAtPath<Cubemap>(Hdri);
            var sky = new Material(Shader.Find("Skybox/Cubemap")) { name = "Sky_Kloofendal" };
            sky.SetTexture("_Tex", cube);
            sky.SetFloat("_Exposure", 1.05f);
            AssetDatabase.CreateAsset(sky, MaterialDir + "/Sky_Kloofendal.mat");
            RenderSettings.skybox = sky;
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Custom;
            RenderSettings.customReflectionTexture = cube;
            RenderSettings.reflectionIntensity = 0.9f;
        }
        RenderSettings.ambientMode = AmbientMode.Trilight;
        RenderSettings.ambientSkyColor = new Color(0.60f, 0.72f, 0.94f) * 0.95f;
        RenderSettings.ambientEquatorColor = new Color(0.74f, 0.73f, 0.70f) * 0.62f;
        RenderSettings.ambientGroundColor = new Color(0.44f, 0.39f, 0.33f) * 0.45f;
        RenderSettings.fog = true;
        RenderSettings.fogMode = FogMode.Linear;
        RenderSettings.fogColor = new Color(0.74f, 0.81f, 0.90f);
        RenderSettings.fogStartDistance = 120f;
        RenderSettings.fogEndDistance = 1100f;

        // post-processing
        var profilePath = SettingsDir + "/Pereira_PostProcess.asset";
        AssetDatabase.DeleteAsset(profilePath);
        var profile = ScriptableObject.CreateInstance<VolumeProfile>();
        AssetDatabase.CreateAsset(profile, profilePath);
        var tone = AddOverride<Tonemapping>(profile);
        tone.mode.Override(TonemappingMode.ACES);
        var bloom = AddOverride<Bloom>(profile);
        bloom.threshold.Override(1.05f);
        bloom.intensity.Override(0.32f);
        bloom.scatter.Override(0.62f);
        var grade = AddOverride<ColorAdjustments>(profile);
        grade.postExposure.Override(0.35f);
        grade.contrast.Override(12f);
        grade.saturation.Override(14f);
        var balance = AddOverride<WhiteBalance>(profile);
        balance.temperature.Override(7f);
        var vignette = AddOverride<Vignette>(profile);
        vignette.intensity.Override(0.2f);
        vignette.smoothness.Override(0.55f);
        EditorUtility.SetDirty(profile);
        var volumeGo = new GameObject("Global Volume");
        var volume = volumeGo.AddComponent<Volume>();
        volume.isGlobal = true;
        volume.sharedProfile = profile;

        AssetDatabase.SaveAssets();
        EditorSceneManager.SaveScene(scene, ScenePath);
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        AssetDatabase.SaveAssets();
        Directory.CreateDirectory("Captures");
        File.WriteAllText("Captures/scene-stats.json", "{\n" +
            $"  \"unity\": \"{Application.unityVersion}\",\n  \"renderers\": {renderers},\n  \"triangles\": {triangles},\n  \"materials\": {Cache.Count},\n  \"poses\": {poses.Count}\n" + "}\n");
    }

    static T AddOverride<T>(VolumeProfile profile) where T : VolumeComponent
    {
        var component = profile.Add<T>(false);
        component.name = typeof(T).Name;
        AssetDatabase.AddObjectToAsset(component, profile);
        return component;
    }

    // ------------------------------------------------------------------ captures
    public static void Capture()
    {
        var cam = Camera.main;
        var rig = cam.GetComponent<CameraRig>();
        Directory.CreateDirectory("Captures/unity");
        var rt = new RenderTexture(CaptureWidth, CaptureHeight, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB) { antiAliasing = 4 };
        var tex = new Texture2D(CaptureWidth, CaptureHeight, TextureFormat.RGB24, false);
        var log = new StringBuilder();
        foreach (var pose in rig.poses)
        {
            rig.Apply(cam, pose);
            cam.targetTexture = rt;
            for (int i = 0; i < 3; i++) cam.Render();
            RenderTexture.active = rt;
            tex.ReadPixels(new Rect(0, 0, CaptureWidth, CaptureHeight), 0, 0);
            tex.Apply();
            RenderTexture.active = null;
            cam.targetTexture = null;
            var path = $"Captures/unity/{pose.name}.png";
            File.WriteAllBytes(path, tex.EncodeToPNG());
            log.AppendLine($"PEREIRA capture {path} pos={pose.position} target={pose.target} fov={pose.fieldOfView}");
        }
        Debug.Log(log.ToString());
        if (rig.TryGet("07", out var oblique)) rig.Apply(cam, oblique);
        rt.Release();
    }
}
