use std::sync::Mutex;

use arboard::{Clipboard, Error};

use crate::app::{KazmasError, KazmasResult};

#[derive(Default)]
pub(crate) struct ClipboardManager {
    clipboard: Mutex<Option<Clipboard>>,
}

impl ClipboardManager {
    pub(crate) fn read(&self) -> KazmasResult<(String, String)> {
        self.access(|clipboard| {
            let html = read_format(clipboard.get().html());
            let text = read_format(clipboard.get_text());

            match (html, text) {
                (Ok(html), Ok(text)) => Ok((html, text)),
                (Ok(html), Err(_)) if !html.is_empty() => Ok((html, String::new())),
                (Err(_), Ok(text)) if !text.is_empty() => Ok((String::new(), text)),
                (Err(error), _) | (_, Err(error)) => Err(error),
            }
        })
    }

    pub(crate) fn write(&self, html: String, text: String) -> KazmasResult<()> {
        self.access(|clipboard| {
            clipboard
                .set_html(html, Some(text))
                .map_err(KazmasError::from)
        })
    }

    pub(crate) fn close(&self) {
        if let Ok(mut clipboard) = self.clipboard.lock() {
            *clipboard = None;
        }
    }

    fn access<T>(
        &self,
        operation: impl FnOnce(&mut Clipboard) -> KazmasResult<T>,
    ) -> KazmasResult<T> {
        let mut clipboard = self
            .clipboard
            .lock()
            .map_err(|_| KazmasError::ClipboardUnavailable)?;
        let clipboard = match clipboard.as_mut() {
            Some(clipboard) => clipboard,
            None => clipboard.insert(Clipboard::new()?),
        };

        operation(clipboard)
    }
}

fn read_format(content: Result<String, Error>) -> KazmasResult<String> {
    match content {
        Err(Error::ContentNotAvailable) => Ok(String::new()),
        other => other.map_err(KazmasError::from),
    }
}
