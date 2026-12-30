use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, Runtime, Window, WindowEvent,
};

const MAIN_WINDOW: &str = "main";

static EXITING: AtomicBool = AtomicBool::new(false);
static TRAY_READY: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TrayClick {
    Reveal,
    Hide,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TrayMenuAction {
    Reveal,
    Quit,
}

pub fn tray_click_action(visible: bool, minimized: bool, focused: bool) -> TrayClick {
    if !visible || minimized || !focused {
        TrayClick::Reveal
    } else {
        TrayClick::Hide
    }
}

pub fn tray_menu_action(id: &str) -> Option<TrayMenuAction> {
    match id {
        "show" => Some(TrayMenuAction::Reveal),
        "quit" => Some(TrayMenuAction::Quit),
        _ => None,
    }
}

pub fn should_hide_on_close(quitting: bool) -> bool {
    !quitting
}

pub fn tray_is_ready() -> bool {
    TRAY_READY.load(Ordering::SeqCst)
}

fn is_exiting() -> bool {
    EXITING.load(Ordering::SeqCst)
}

pub fn reveal_main(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return;
    };
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

fn apply_tray_click(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return;
    };
    let visible = window.is_visible().unwrap_or(false);
    let minimized = window.is_minimized().unwrap_or(false);
    let focused = window.is_focused().unwrap_or(false);
    match tray_click_action(visible, minimized, focused) {
        TrayClick::Reveal => reveal_main(app),
        TrayClick::Hide => {
            let _ = window.hide();
        }
    }
}

pub fn request_exit(app: &AppHandle) {
    EXITING.store(true, Ordering::SeqCst);
    app.exit(0);
}

pub fn on_window_event<R: Runtime>(window: &Window<R>, event: &WindowEvent) {
    let WindowEvent::CloseRequested { api, .. } = event else {
        return;
    };
    if tray_is_ready() && should_hide_on_close(is_exiting()) {
        api.prevent_close();
        let _ = window.hide();
    }
}

/// Installs a StatusNotifier icon so Maestro stays available from the panel.
///
/// On Linux, libayatana does not emit tray click events. The menu is the control:
/// Mostrar brings the window back, Sair quits. Closing the window hides it.
pub fn install(app: &AppHandle) -> Result<(), String> {
    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or_else(|| "janela sem ícone para a bandeja".to_string())?;

    let show =
        MenuItem::with_id(app, "show", "Mostrar", true, None::<&str>).map_err(|e| e.to_string())?;
    let separator = PredefinedMenuItem::separator(app).map_err(|e| e.to_string())?;
    let quit =
        MenuItem::with_id(app, "quit", "Sair", true, None::<&str>).map_err(|e| e.to_string())?;
    let menu = Menu::with_items(app, &[&show, &separator, &quit]).map_err(|e| e.to_string())?;

    let mut builder = TrayIconBuilder::with_id("maestro")
        .icon(icon)
        .menu(&menu)
        .tooltip("Maestro")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match tray_menu_action(event.id.as_ref()) {
            Some(TrayMenuAction::Reveal) => reveal_main(app),
            Some(TrayMenuAction::Quit) => request_exit(app),
            None => {}
        });

    // Click toggling works on Windows and macOS. Linux ignores this callback.
    builder = builder.on_tray_icon_event(|tray, event| {
        if let TrayIconEvent::Click {
            button: MouseButton::Left,
            button_state: MouseButtonState::Up,
            ..
        } = event
        {
            apply_tray_click(tray.app_handle());
        }
    });

    builder.build(app).map_err(|e| e.to_string())?;
    TRAY_READY.store(true, Ordering::SeqCst);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_click_reveals_when_hidden() {
        assert_eq!(tray_click_action(false, false, false), TrayClick::Reveal);
    }

    #[test]
    fn tray_click_reveals_when_minimized() {
        assert_eq!(tray_click_action(true, true, false), TrayClick::Reveal);
    }

    #[test]
    fn tray_click_reveals_when_visible_but_unfocused() {
        assert_eq!(tray_click_action(true, false, false), TrayClick::Reveal);
    }

    #[test]
    fn tray_click_hides_when_already_focused() {
        assert_eq!(tray_click_action(true, false, true), TrayClick::Hide);
    }

    #[test]
    fn menu_maps_show_and_quit() {
        assert_eq!(tray_menu_action("show"), Some(TrayMenuAction::Reveal));
        assert_eq!(tray_menu_action("quit"), Some(TrayMenuAction::Quit));
        assert_eq!(tray_menu_action("other"), None);
    }

    #[test]
    fn close_hides_until_the_user_quits() {
        assert!(should_hide_on_close(false));
        assert!(!should_hide_on_close(true));
    }
}
