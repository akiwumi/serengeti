import QuickLook
import UIKit
import UniformTypeIdentifiers

final class StudyMaterials: NSObject, UIDocumentPickerDelegate, QLPreviewControllerDataSource, QLPreviewControllerDelegate {
    private var selection: ((URL?) -> Void)?
    private var previewURL: URL?
    private var scoped = false

    func pick(types: [UTType], presenting controller: UIViewController, completion: @escaping (URL?) -> Void) {
        guard selection == nil else { completion(nil); return }
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: types)
        selection = completion
        picker.delegate = self
        controller.present(picker, animated: true)
    }

    func remember(_ url: URL, as id: String) throws {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        let bookmark = try url.bookmarkData()
        UserDefaults.standard.set(bookmark, forKey: "study-material:(id)")
    }

    func open(id: String, presenting controller: UIViewController) -> Bool {
        guard previewURL == nil, let bookmark = UserDefaults.standard.data(forKey: "study-material:(id)") else { return false }
        var stale = false
        guard let url = try? URL(resolvingBookmarkData: bookmark, bookmarkDataIsStale: &stale), !stale else { return false }
        scoped = url.startAccessingSecurityScopedResource()
        guard FileManager.default.isReadableFile(atPath: url.path) else {
            if scoped { url.stopAccessingSecurityScopedResource() }
            scoped = false
            return false
        }
        previewURL = url
        let preview = QLPreviewController()
        preview.dataSource = self
        preview.delegate = self
        controller.present(preview, animated: true)
        return true
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        let completion = selection
        selection = nil
        completion?(urls.first)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        let completion = selection
        selection = nil
        completion?(nil)
    }

    func numberOfPreviewItems(in controller: QLPreviewController) -> Int { previewURL == nil ? 0 : 1 }
    func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> any QLPreviewItem {
        previewURL as NSURL? ?? NSURL(fileURLWithPath: "/")
    }
    func previewControllerDidDismiss(_ controller: QLPreviewController) {
        if scoped { previewURL?.stopAccessingSecurityScopedResource() }
        previewURL = nil
        scoped = false
    }
}
