"""Internal QA: compile the exact WebGL shaders with EGL/GLES2 and render geometry.
No browser is launched. This validates graphics independently of browser layout.
"""
import ctypes as C
import json
import os
import sys
from pathlib import Path
from PIL import Image

os.environ['EGL_PLATFORM'] = 'surfaceless'
egl = C.CDLL('libEGL.so.1')

def eglfn(name, restype, args):
    f = getattr(egl, name)
    f.restype = restype
    f.argtypes = args
    return f

V = C.c_void_p
I = C.c_int
U = C.c_uint
F = C.c_float
get_display = eglfn('eglGetDisplay', V, [V])
display = get_display(V(0))
initialize = eglfn('eglInitialize', U, [V, C.POINTER(I), C.POINTER(I)])
major, minor = I(), I()
assert initialize(display, C.byref(major), C.byref(minor))
assert eglfn('eglBindAPI', U, [U])(0x30A0)
attribs = (I * 15)(0x3033, 1, 0x3040, 4, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3025, 24, 0x3021, 8, 0x3038)
config, count = V(), I()
assert eglfn('eglChooseConfig', U, [V, C.POINTER(I), C.POINTER(V), I, C.POINTER(I)])(display, attribs, C.byref(config), 1, C.byref(count)) and count.value
width, height = 1100, 780
surface_attribs = (I * 5)(0x3057, width, 0x3056, height, 0x3038)
surface = eglfn('eglCreatePbufferSurface', V, [V, V, C.POINTER(I)])(display, config, surface_attribs)
ctx_attribs = (I * 3)(0x3098, 2, 0x3038)
context = eglfn('eglCreateContext', V, [V, V, V, C.POINTER(I)])(display, config, None, ctx_attribs)
assert context and surface
assert eglfn('eglMakeCurrent', U, [V, V, V, V])(display, surface, surface, context)
proc = eglfn('eglGetProcAddress', V, [C.c_char_p])
def gl(name, restype, *args):
    address = proc(name.encode())
    assert address, name
    return C.CFUNCTYPE(restype, *args)(address)

data = json.loads(Path(sys.argv[1]).read_text())
def shader(kind, text):
    s = gl('glCreateShader', U, U)(kind)
    source = C.c_char_p(text.encode())
    gl('glShaderSource', None, U, I, C.POINTER(C.c_char_p), C.POINTER(I))(s, 1, C.byref(source), None)
    gl('glCompileShader', None, U)(s)
    status = I()
    gl('glGetShaderiv', None, U, U, C.POINTER(I))(s, 0x8B81, C.byref(status))
    if not status.value:
        log = C.create_string_buffer(4096)
        gl('glGetShaderInfoLog', None, U, I, C.POINTER(I), V)(s, 4096, None, log)
        raise RuntimeError(log.value.decode())
    return s

program = gl('glCreateProgram', U)()
for kind, text in [(0x8B31, data['vs']), (0x8B30, data['fs'])]:
    gl('glAttachShader', None, U, U)(program, shader(kind, text))
gl('glLinkProgram', None, U)(program)
status = I()
gl('glGetProgramiv', None, U, U, C.POINTER(I))(program, 0x8B82, C.byref(status))
if not status.value:
    log=C.create_string_buffer(4096)
    gl('glGetProgramInfoLog',None,U,I,C.POINTER(I),V)(program,4096,None,log)
    raise RuntimeError('shader link failed: '+log.value.decode())
gl('glUseProgram', None, U)(program)
buffer = U()
gl('glGenBuffers', None, I, C.POINTER(U))(1, C.byref(buffer))
gl('glBindBuffer', None, U, U)(0x8892, buffer)
vertices = (F * len(data['vertices']))(*data['vertices'])
gl('glBufferData', None, U, C.c_ssize_t, V, U)(0x8892, C.sizeof(vertices), vertices, 0x88E4)
for name, size, offset in [('aPosition', 3, 0), ('aNormal', 3, 12), ('aColor', 3, 24), ('aGlow', 1, 36)]:
    loc = gl('glGetAttribLocation', I, U, C.c_char_p)(program, name.encode())
    gl('glEnableVertexAttribArray', None, U)(loc)
    gl('glVertexAttribPointer', None, U, I, U, U, I, V)(loc, size, 0x1406, 0, 40, V(offset))
vp = (F * 16)(*data['vp'])
loc = gl('glGetUniformLocation', I, U, C.c_char_p)(program, b'uVP')
gl('glUniformMatrix4fv', None, I, I, U, C.POINTER(F))(loc, 1, 0, vp)
identity = (F * 16)(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)
loc = gl('glGetUniformLocation', I, U, C.c_char_p)(program, b'uModel')
gl('glUniformMatrix4fv', None, I, I, U, C.POINTER(F))(loc, 1, 0, identity)
for name, value in [('uOpacity',1),('uDetail',1),('uShield',1),('uGuard',1),('uWalk',0),('uFlash',0)]:
    loc = gl('glGetUniformLocation', I, U, C.c_char_p)(program, name.encode())
    gl('glUniform1f',None,I,F)(loc,value)
for name, value in [('uEye',data.get('eye',[9,12,10])),('uTeam',[.48,.78,.87])]:
    loc=gl('glGetUniformLocation',I,U,C.c_char_p)(program,name.encode())
    gl('glUniform3f',None,I,F,F,F)(loc,*value)
gl('glViewport', None, I, I, I, I)(0, 0, width, height)
gl('glEnable', None, U)(0x0B71)
gl('glDepthFunc', None, U)(0x0203)
gl('glClearColor', None, F, F, F, F)(.055, .084, .117, 1)
gl('glClear', None, U)(0x4000 | 0x0100)
gl('glDrawArrays', None, U, I, I)(4, 0, len(vertices)//10)
if data.get('art'):
    texture=U();gl('glGenTextures',None,I,C.POINTER(U))(1,C.byref(texture));gl('glBindTexture',None,U,U)(0x0DE1,texture)
    atlas=Image.open(data['atlas']).convert('RGBA');raw=atlas.tobytes();pixels_texture=C.create_string_buffer(raw)
    gl('glTexImage2D',None,U,I,I,I,I,I,U,U,V)(0x0DE1,0,0x1908,atlas.width,atlas.height,0,0x1908,0x1401,pixels_texture)
    for parameter,value in [(0x2801,0x2601),(0x2800,0x2601),(0x2802,0x812F),(0x2803,0x812F)]:gl('glTexParameteri',None,U,U,I)(0x0DE1,parameter,value)
    def uniform(name):return gl('glGetUniformLocation',I,U,C.c_char_p)(program,name.encode())
    gl('glUniform1i',None,I,I)(uniform('uArt'),0)
    gl('glUniform1f',None,I,F)(uniform('uUseArt'),1)
    gl('glEnable',None,U)(0x0BE2);gl('glBlendFunc',None,U,U)(0x0302,0x0303)
    for item in data['art']:
        verts=(F*len(item['vertices']))(*item['vertices']);gl('glBufferData',None,U,C.c_ssize_t,V,U)(0x8892,C.sizeof(verts),verts,0x88E4)
        model=(F*16)(*item['model']);gl('glUniformMatrix4fv',None,I,I,U,C.POINTER(F))(uniform('uModel'),1,0,model)
        gl('glUniform4f',None,I,F,F,F,F)(uniform('uArtRect'),*item['rect'])
        gl('glUniform1f',None,I,F)(uniform('uMirror'),item['mirror'])
        gl('glDrawArrays',None,U,I,I)(4,0,len(verts)//10)
error = gl('glGetError', U)()
assert error == 0, hex(error)
pixels = (C.c_ubyte * (width * height * 4))()
gl('glReadPixels', None, I, I, I, I, U, U, V)(0, 0, width, height, 0x1908, 0x1401, pixels)
image = Image.frombytes('RGBA', (width, height), bytes(pixels)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
image.save(sys.argv[2])
print('PASS GLES2 shader compile, link, draw:', len(vertices)//10, 'vertices; image', sys.argv[2])
