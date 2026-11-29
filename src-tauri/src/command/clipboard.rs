use std::sync::Arc;

use serde::{Deserialize, Serialize};
use specta::Type;
use tauri::{State, async_runtime::spawn_blocking};

use super::error::CommandResult;
use crate::{app::KazmasError, state::AppState};

#[derive(Deserialize, Serialize, Type)]
pub(super) struct EditorClipboardContent {
    html: String,
    text: String,
}

#[tauri::command]
#[specta::specta]
pub(super) async fn read_clipboard(
    state: State<'_, AppState>,
) -> CommandResult<EditorClipboardContent> {
    let clipboard = Arc::clone(state.clipboard_manager());
    let (html, text) = spawn_blocking(move || clipboard.read())
        .await
        .map_err(KazmasError::from)??;

    Ok(EditorClipboardContent { html, text })
}

#[tauri::command]
#[specta::specta]
pub(super) async fn write_clipboard(
    state: State<'_, AppState>,
    content: EditorClipboardContent,
) -> CommandResult<()> {
    let clipboard = Arc::clone(state.clipboard_manager());
    spawn_blocking(move || clipboard.write(content.html, content.text))
        .await
        .map_err(KazmasError::from)??;

    Ok(())
}
