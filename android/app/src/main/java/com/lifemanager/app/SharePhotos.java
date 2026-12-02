package com.lifemanager.app;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "SharePhotos")
public class SharePhotos extends Plugin {
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();
    private static final long MAX_IMAGE_BYTES = 32L * 1024 * 1024;
    private static final long MAX_PENDING_BYTES = 128L * 1024 * 1024;
    private static final long PENDING_LIFE_MS = 24L * 60 * 60 * 1000;
    private static final int CHUNK_BYTES = 512 * 1024;
    private static long lastId;

    @Override
    public void load() {
        Intent intent = getActivity().getIntent();
        if (receive(intent)) getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        receive(intent);
    }

    private boolean receive(Intent intent) {
        if (intent == null || intent.getType() == null || !intent.getType().startsWith("image/")) return false;
        String action = intent.getAction();
        if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) return false;
        LinkedHashSet<Uri> uris = new LinkedHashSet<>();
        try {
            if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
                ArrayList<Uri> streams = IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri.class);
                if (streams != null) uris.addAll(streams);
            } else {
                Uri stream = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
                if (stream != null) uris.add(stream);
            }
        } catch (RuntimeException ignored) {
            // Some senders supply a malformed EXTRA_STREAM but valid ClipData.
        }
        ClipData clip = intent.getClipData();
        if (clip != null) {
            for (int i = 0; i < clip.getItemCount(); i++) {
                Uri uri = clip.getItemAt(i).getUri();
                if (uri != null) uris.add(uri);
            }
        }
        WORK.execute(() -> {
            long used = 0;
            for (File file : pendingFiles()) used += file.length();
            int failed = uris.isEmpty() ? 1 : 0;
            for (Uri uri : uris) {
                try {
                    used += stage(uri, Math.min(MAX_IMAGE_BYTES, MAX_PENDING_BYTES - used));
                } catch (IOException | RuntimeException ignored) {
                    failed++;
                }
            }
            JSObject result = new JSObject().put("failed", failed);
            getActivity().runOnUiThread(() -> notifyListeners("photosShared", result, true));
        });
        return true;
    }

    private File directory() {
        return new File(getContext().getCacheDir(), "shared-photos");
    }

    private File[] pendingFiles() {
        File[] files = directory().listFiles(file -> file.isFile());
        if (files == null) return new File[0];
        long expiresBefore = System.currentTimeMillis() - PENDING_LIFE_MS;
        return Arrays.stream(files).filter(file -> {
            if (file.getName().endsWith(".part") || file.lastModified() < expiresBefore) {
                file.delete();
                return false;
            }
            return file.getName().matches("[0-9]+\\.[a-z0-9]+");
        }).sorted(Comparator.comparing(File::getName)).toArray(File[]::new);
    }

    private long stage(Uri uri, long limit) throws IOException {
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
            || (getContext().getPackageName() + ".fileprovider").equals(uri.getAuthority()) || limit <= 0) {
            throw new IOException("Unavailable shared image");
        }
        File dir = directory();
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Could not open the share cache");
        File part = File.createTempFile("photo-", ".part", dir);
        try {
            long length = 0;
            try (InputStream input = getContext().getContentResolver().openInputStream(uri);
                 FileOutputStream output = new FileOutputStream(part)) {
                if (input == null) throw new IOException("Could not open the shared image");
                byte[] buffer = new byte[16384];
                for (int read; (read = input.read(buffer)) != -1;) {
                    length += read;
                    if (length > limit) throw new IOException("Shared image exceeds the available cache");
                    output.write(buffer, 0, read);
                }
            }
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(part.getAbsolutePath(), bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0 || (long) bounds.outWidth * bounds.outHeight > 64_000_000
                || bounds.outMimeType == null) throw new IOException("Unsupported shared image");
            String extension = MimeTypeMap.getSingleton().getExtensionFromMimeType(bounds.outMimeType);
            if (extension == null) throw new IOException("Unsupported image type");
            lastId = Math.max(System.currentTimeMillis(), lastId + 1);
            if (!part.renameTo(new File(dir, lastId + "." + extension))) throw new IOException("Could not keep the shared image");
            return length;
        } finally {
            part.delete();
        }
    }

    @PluginMethod
    public void pending(PluginCall call) {
        WORK.execute(() -> {
            JSArray photos = new JSArray();
            for (File file : pendingFiles()) {
                String name = file.getName();
                int dot = name.indexOf('.');
                photos.put(new JSObject()
                    .put("id", name.substring(0, dot))
                    .put("size", file.length())
                    .put("type", MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1))));
            }
            call.resolve(new JSObject().put("photos", photos));
        });
    }

    @PluginMethod
    public void read(PluginCall call) {
        String id = call.getString("id", "");
        int offset = call.getInt("offset", -1);
        WORK.execute(() -> {
            for (File file : pendingFiles()) {
                String name = file.getName();
                if (!id.equals(name.substring(0, name.indexOf('.')))) continue;
                long size = file.length();
                if (offset < 0 || offset >= size) break;
                try (RandomAccessFile input = new RandomAccessFile(file, "r")) {
                    byte[] bytes = new byte[(int) Math.min(CHUNK_BYTES, size - offset)];
                    input.seek(offset);
                    input.readFully(bytes);
                    call.resolve(new JSObject().put("data", Base64.encodeToString(bytes, Base64.NO_WRAP)));
                    return;
                } catch (IOException ignored) {
                    break;
                }
            }
            call.reject("Shared photo unavailable");
        });
    }

    @PluginMethod
    public void discard(PluginCall call) {
        JSArray ids = call.getArray("ids", new JSArray());
        WORK.execute(() -> {
            for (File file : pendingFiles()) {
                String name = file.getName();
                String id = name.substring(0, name.indexOf('.'));
                for (int i = 0; i < ids.length(); i++) {
                    if (id.equals(ids.optString(i)) && !file.delete()) {
                        call.reject("Could not remove the staged photo");
                        return;
                    }
                }
            }
            call.resolve();
        });
    }
}
