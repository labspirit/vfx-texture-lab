"""Run using Unreal Editor's Execute Python Script command."""
import json
from pathlib import Path
import unreal

folder = Path(__file__).resolve().parent
settings = json.loads((folder / "sheet.json").read_text(encoding="utf-8"))
tools = unreal.AssetToolsHelpers.get_asset_tools()
dest = "/Game/Ember"
texture_path, texture_name = tools.create_unique_asset_name(dest + "/T_EmberSheet", "")
task = unreal.AssetImportTask()
task.set_editor_property("filename", str(folder / "sheet.png"))
task.set_editor_property("destination_path", dest)
task.set_editor_property("destination_name", texture_name)
task.set_editor_property("automated", True)
task.set_editor_property("save", True)
tools.import_asset_tasks([task])
texture = unreal.load_asset(task.get_editor_property("imported_object_paths")[0])
_, material_name = tools.create_unique_asset_name(dest + "/M_EmberSheet", "")
material = tools.create_asset(material_name, dest, unreal.Material, unreal.MaterialFactoryNew())
material.set_editor_property("blend_mode", unreal.BlendMode.BLEND_ADDITIVE if settings["blend"] == "add" else unreal.BlendMode.BLEND_TRANSLUCENT)
material.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
editing = unreal.MaterialEditingLibrary
sample = editing.create_material_expression(material, unreal.MaterialExpressionParticleSubUV, -400, 0)
sample.set_editor_property("texture", texture)
editing.connect_material_property(sample, "RGB", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
editing.connect_material_property(sample, "A", unreal.MaterialProperty.MP_OPACITY)
editing.recompile_material(material)
unreal.EditorAssetLibrary.save_loaded_asset(material)
unreal.log("Ember sheet ready. Niagara Sprite Renderer Sub Image Size: {} x {}, frames 0–{}, {} FPS.".format(settings["columns"], settings["rows"], settings["frames"]-1, settings["fps"]))

