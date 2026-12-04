using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using Unity.Profiling;
using UnityEngine;

/// <summary>
/// Runs only when the player is started with -benchmark. Mirrors the Three.js protocol:
/// fixed oblique camera, 10 s warm-up, three 30 s runs, median and p95 frame time.
/// Usage: Player.exe -benchmark -benchmarkOut path.json [-benchmarkPose 07] [-benchmarkShot path.png]
/// </summary>
public class BenchmarkRunner : MonoBehaviour
{
    const float WarmupSeconds = 10f;
    const float RunSeconds = 30f;
    const int Runs = 3;

    ProfilerRecorder drawCalls, batches, triangles, setPass;

    static string Arg(string name)
    {
        var args = Environment.GetCommandLineArgs();
        for (int i = 0; i < args.Length - 1; i++)
            if (args[i] == name) return args[i + 1];
        return null;
    }

    static bool HasArg(string name) => Array.IndexOf(Environment.GetCommandLineArgs(), name) >= 0;

    IEnumerator Start()
    {
        if (!HasArg("-benchmark")) yield break;

        QualitySettings.vSyncCount = 0;
        Application.targetFrameRate = -1;
        var cam = GetComponent<Camera>();
        var rig = GetComponent<CameraRig>();
        var poseName = Arg("-benchmarkPose") ?? "07";
        if (rig != null && rig.TryGet(poseName, out var pose)) rig.Apply(cam, pose);

        drawCalls = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Draw Calls Count");
        batches = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Batches Count");
        triangles = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Triangles Count");
        setPass = ProfilerRecorder.StartNew(ProfilerCategory.Render, "SetPass Calls Count");

        float t = 0f;
        while (t < WarmupSeconds) { t += Time.unscaledDeltaTime; yield return null; }

        var shot = Arg("-benchmarkShot");
        if (!string.IsNullOrEmpty(shot))
        {
            ScreenCapture.CaptureScreenshot(shot);
            yield return null;
            yield return null;
        }

        var sb = new StringBuilder();
        var medians = new List<double>();
        var p95s = new List<double>();
        sb.Append("{\n");
        sb.AppendFormat(CultureInfo.InvariantCulture, "  \"unity\": \"{0}\",\n  \"graphicsDevice\": \"{1}\",\n  \"graphicsApi\": \"{2}\",\n", Application.unityVersion, SystemInfo.graphicsDeviceName, SystemInfo.graphicsDeviceType);
        sb.AppendFormat(CultureInfo.InvariantCulture, "  \"resolution\": [{0}, {1}],\n  \"pose\": \"{2}\",\n  \"warmupSeconds\": {3},\n  \"runSeconds\": {4},\n  \"runs\": [\n", Screen.width, Screen.height, poseName, WarmupSeconds, RunSeconds);
        for (int run = 0; run < Runs; run++)
        {
            var frames = new List<float>(8192);
            float elapsed = 0f;
            while (elapsed < RunSeconds)
            {
                yield return null;
                float dt = Time.unscaledDeltaTime;
                frames.Add(dt * 1000f);
                elapsed += dt;
            }
            frames.Sort();
            double median = frames[frames.Count / 2];
            double p95 = frames[Mathf.Min(frames.Count - 1, (int)(frames.Count * 0.95f))];
            medians.Add(median);
            p95s.Add(p95);
            sb.AppendFormat(CultureInfo.InvariantCulture,
                "    {{ \"frames\": {0}, \"medianFrameMs\": {1:F2}, \"p95FrameMs\": {2:F2}, \"avgFps\": {3:F1}, \"drawCalls\": {4}, \"batches\": {5}, \"setPassCalls\": {6}, \"triangles\": {7} }}{8}\n",
                frames.Count, median, p95, frames.Count / elapsed, drawCalls.LastValue, batches.LastValue, setPass.LastValue, triangles.LastValue, run < Runs - 1 ? "," : "");
        }
        medians.Sort();
        p95s.Sort();
        sb.AppendFormat(CultureInfo.InvariantCulture, "  ],\n  \"summary\": {{ \"medianFrameMs\": {0:F2}, \"p95FrameMs\": {1:F2} }}\n}}\n", medians[Runs / 2], p95s[Runs / 2]);

        var path = Arg("-benchmarkOut") ?? Path.Combine(Application.persistentDataPath, "benchmark.json");
        File.WriteAllText(path, sb.ToString());
        Application.Quit(0);
    }

    void OnDestroy()
    {
        drawCalls.Dispose();
        batches.Dispose();
        triangles.Dispose();
        setPass.Dispose();
    }
}
