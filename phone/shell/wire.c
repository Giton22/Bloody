// The one way from Blood to Java: a line of JSON for app.bloody.Wire. What comes back arrives as an event of the view.
#include <jni.h>
#include <stddef.h>
#include <stdint.h>

int32_t blood_android_register_view(uint64_t java_vm);

static JavaVM *g_vm;
static jclass g_wire;
static jmethodID g_ask;

int32_t bloody_phone_ready(uint64_t java_vm) {
    JNIEnv *env = NULL;
    g_vm = (JavaVM *)(uintptr_t)java_vm;
    if ((*g_vm)->GetEnv(g_vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK) return JNI_ERR;
    jclass found = (*env)->FindClass(env, "app/bloody/Wire");
    if (!found) return JNI_ERR;
    g_wire = (*env)->NewGlobalRef(env, found);
    g_ask = (*env)->GetStaticMethodID(env, g_wire, "ask", "([B)V");
    if (!g_ask) return JNI_ERR;
    return blood_android_register_view(java_vm);
}

// Called on the thread of the view, which Java made, so it always has an environment.
void bloody_phone_ask(const uint8_t *text, size_t len) {
    JNIEnv *env = NULL;
    if (!g_vm || (*g_vm)->GetEnv(g_vm, (void **)&env, JNI_VERSION_1_6) != JNI_OK) return;
    jbyteArray bytes = (*env)->NewByteArray(env, (jsize)len);
    if (!bytes) { (*env)->ExceptionClear(env); return; }
    (*env)->SetByteArrayRegion(env, bytes, 0, (jsize)len, (const jbyte *)text);
    (*env)->CallStaticVoidMethod(env, g_wire, g_ask, bytes);
    if ((*env)->ExceptionCheck(env)) (*env)->ExceptionClear(env);
    (*env)->DeleteLocalRef(env, bytes);
}
