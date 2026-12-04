using System;
using UnityEngine;

/// <summary>Named viewpoints shared by the editor capture step and the runtime benchmark.</summary>
public class CameraRig : MonoBehaviour
{
    [Serializable]
    public struct Pose
    {
        public string name;
        public Vector3 position;
        public Vector3 target;
        public float fieldOfView;
    }

    public Pose[] poses = Array.Empty<Pose>();

    public bool TryGet(string nameContains, out Pose pose)
    {
        foreach (var candidate in poses)
        {
            if (candidate.name.Contains(nameContains))
            {
                pose = candidate;
                return true;
            }
        }
        pose = default;
        return false;
    }

    public void Apply(Camera cam, Pose pose)
    {
        cam.transform.position = pose.position;
        cam.transform.LookAt(pose.target);
        cam.fieldOfView = pose.fieldOfView;
    }
}
