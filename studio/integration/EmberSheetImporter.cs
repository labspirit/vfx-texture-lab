#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEngine;

public static class EmberSheetImporter
{
    [System.Serializable] private class Settings {
        public int columns, rows, frames, count, seed;
        public float fps, seconds, spread, size;
        public string blend;
    }

    [MenuItem("Assets/Ember/Create Particle Prefab", true)]
    private static bool HasSheet() { return Selection.activeObject is Texture2D; }

    [MenuItem("Assets/Ember/Create Particle Prefab")]
    private static void Build() {
        var texture = Selection.activeObject as Texture2D;
        var dir = Path.GetDirectoryName(AssetDatabase.GetAssetPath(texture)).Replace('\\','/');
        var settingsPath = Path.Combine(dir, "sheet.json");
        if (!File.Exists(settingsPath)) { Debug.LogError("Place sheet.json beside the selected sheet texture."); return; }
        var s = JsonUtility.FromJson<Settings>(File.ReadAllText(settingsPath));
        var shader = Shader.Find("Universal Render Pipeline/Particles/Unlit");
        if (!shader) shader = Shader.Find("Particles/Standard Unlit");
        if (!shader) { Debug.LogError("Install a Unity particle shader first."); return; }
        var material = new Material(shader);
        material.mainTexture = texture;
        if(material.HasProperty("_BaseMap")) material.SetTexture("_BaseMap",texture);
        if(material.HasProperty("_Surface")) material.SetFloat("_Surface",1);
        if(material.HasProperty("_ZWrite")) material.SetFloat("_ZWrite",0);
        if(material.HasProperty("_SrcBlend"))material.SetFloat("_SrcBlend",(float)UnityEngine.Rendering.BlendMode.SrcAlpha);
        if(material.HasProperty("_DstBlend"))material.SetFloat("_DstBlend",(float)(s.blend=="add"?UnityEngine.Rendering.BlendMode.One:UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha));
        material.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");material.renderQueue=3000;
        AssetDatabase.CreateAsset(material,AssetDatabase.GenerateUniqueAssetPath(dir+"/Ember Particle.mat"));
        var go=new GameObject("Ember Particles");
        try {
            var ps=go.AddComponent<ParticleSystem>();
            ps.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
            ps.randomSeed=(uint)Mathf.Max(1,s.seed);
            var main=ps.main;main.duration=s.seconds;main.startLifetime=s.seconds;main.startSize=s.size;main.maxParticles=s.count;
            var emission=ps.emission;emission.rateOverTime=s.count/s.seconds;
            var shape=ps.shape;shape.shapeType=ParticleSystemShapeType.Cone;shape.angle=Mathf.Atan(s.spread)*Mathf.Rad2Deg;
            var anim=ps.textureSheetAnimation;anim.enabled=true;anim.numTilesX=s.columns;anim.numTilesY=s.rows;
            anim.frameOverTime=new ParticleSystem.MinMaxCurve(1f,AnimationCurve.Linear(0,0,1,(s.frames-.001f)/(s.columns*s.rows)));
            go.GetComponent<ParticleSystemRenderer>().sharedMaterial=material;
            PrefabUtility.SaveAsPrefabAsset(go,AssetDatabase.GenerateUniqueAssetPath(dir+"/Ember Particles.prefab"));
        } finally { Object.DestroyImmediate(go); }
    }
}
#endif

