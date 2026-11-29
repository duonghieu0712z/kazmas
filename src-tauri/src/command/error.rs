use serde::Serialize;
use specta::Type;

use crate::app::KazmasError;

pub(super) type CommandResult<T> = Result<T, CommandError>;

#[derive(Debug, Clone, Copy, Serialize, Type)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub(super) enum CommandErrorCode {
    // Internal errors
    AlreadyExists,
    Invalid,
    NotFound,
    // External errors
    Clipboard,
    Font,
    Io,
    Json,
    Sqlite,
    StripPrefix,
    Strum,
    Tauri,
    Uuid,
    WalkDir,
    Zip,
}

#[derive(Debug, Clone, Serialize, Type)]
pub(super) struct CommandError {
    code: CommandErrorCode,
    message: String,
}

impl From<KazmasError> for CommandError {
    fn from(error: KazmasError) -> Self {
        let code = match error {
            KazmasError::AlreadyExists(_) => CommandErrorCode::AlreadyExists,
            KazmasError::Clipboard(_) | KazmasError::ClipboardUnavailable => {
                CommandErrorCode::Clipboard
            },
            KazmasError::Invalid(_) => CommandErrorCode::Invalid,
            KazmasError::NotFound(_) => CommandErrorCode::NotFound,
            KazmasError::Font(_) => CommandErrorCode::Font,
            KazmasError::Io(_) => CommandErrorCode::Io,
            KazmasError::Json(_) => CommandErrorCode::Json,
            KazmasError::Sqlite(_) => CommandErrorCode::Sqlite,
            KazmasError::StripPrefix(_) => CommandErrorCode::StripPrefix,
            KazmasError::Strum(_) => CommandErrorCode::Strum,
            KazmasError::Tauri(_) => CommandErrorCode::Tauri,
            KazmasError::Uuid(_) => CommandErrorCode::Uuid,
            KazmasError::WalkDir(_) => CommandErrorCode::WalkDir,
            KazmasError::Zip(_) => CommandErrorCode::Zip,
        };

        Self {
            code,
            message: error.to_string(),
        }
    }
}
