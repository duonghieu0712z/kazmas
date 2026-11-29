mod clipboard;
mod error;
mod font;
mod menu;
mod node;
mod world;

#[cfg(feature = "desktop-tests")]
pub(crate) mod testing;

use tauri_specta::{Commands, collect_commands};

#[allow(clippy::items_after_statements)]
pub(crate) fn commands() -> Commands<tauri::Wry> {
    collect_commands![
        font::get_system_fonts,
        menu::execute_menu_command,
        world::get_world,
        world::create_world,
        world::open_world,
        world::close_world,
        node::get_node,
        node::get_manuscripts,
        node::get_wikis,
        node::get_trash,
        node::empty_trash,
        node::restore_trash,
        node::get_metadata,
        node::get_document,
        node::create_folder,
        node::create_manuscript_entry,
        node::create_wiki_entry,
        node::update_node,
        node::move_manuscript_node,
        node::update_metadata,
        node::update_document,
        node::delete_node,
        node::restore_node,
        node::purge_node,
        clipboard::read_clipboard,
        clipboard::write_clipboard,
    ]
}
