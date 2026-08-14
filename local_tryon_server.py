import base64
import io
import os
import re
import subprocess

from flask import Flask, jsonify, request
from PIL import Image, ImageDraw, ImageFilter, ImageOps

app = Flask(__name__)

UPLOAD_FOLDER = 'tryon_uploads'
OUTPUT_FOLDER = 'tryon_outputs'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

# OOTDiffusion integration
OOTD_REPO_PATH = os.getenv('OOTD_REPO_PATH', './OOTDiffusion')
OOTD_RUN_SCRIPT = os.path.join(OOTD_REPO_PATH, 'run', 'run_ootd.py')
OOTD_CHECKPOINTS = os.path.join(OOTD_REPO_PATH, 'checkpoints')

DATA_URI_PATTERN = re.compile(r'^data:image/(png|jpeg|jpg);base64,(.+)$')


def decode_data_uri(data_uri: str) -> Image.Image:
    match = DATA_URI_PATTERN.match(data_uri)
    if not match:
        raise ValueError('Invalid image data URI.')

    image_data = base64.b64decode(match.group(2))
    return Image.open(io.BytesIO(image_data)).convert('RGB')


def encode_image_to_data_uri(image: Image.Image) -> str:
    buffered = io.BytesIO()
    image.save(buffered, format='JPEG', quality=90)
    encoded = base64.b64encode(buffered.getvalue()).decode('utf-8')
    return f'data:image/jpeg;base64,{encoded}'


def map_category_to_ootd(category: str) -> int:
    """Map app category to OOTDiffusion category: 0=upperbody, 1=lowerbody, 2=dress"""
    if category == 'dresses':
        return 2
    elif category == 'lower_body':
        return 1
    else:  # upper_body or default
        return 0


def run_ootd_inference(person_path: str, garment_path: str, category: str) -> str:
    """Run OOTDiffusion inference and return output image path"""
    ootd_category = map_category_to_ootd(category)
    output_filename = f"ootd_result_{len(os.listdir(OUTPUT_FOLDER)) + 1}.jpg"
    output_path = os.path.join(OUTPUT_FOLDER, output_filename)

    # Use full-body model for dresses, half-body for others
    model_type = 'dc' if ootd_category == 2 else 'hd'
    cmd = [
        'python', OOTD_RUN_SCRIPT,
        '--model_path', person_path,
        '--cloth_path', garment_path,
        '--model_type', model_type,
        '--category', str(ootd_category),
        '--scale', '2.0',
        '--sample', '1',  # Reduce samples for speed
    ]

    try:
        result = subprocess.run(cmd, cwd=OOTD_REPO_PATH, capture_output=True, text=True, timeout=300)
        if result.returncode != 0:
            raise Exception(f"OOTDiffusion failed: {result.stderr}")

        # OOTDiffusion saves to a default path, find the latest output
        # Assuming it saves in the current directory or a results folder
        possible_paths = [
            os.path.join(OOTD_REPO_PATH, 'results', 'tryon.jpg'),  # Common output path
            os.path.join(OOTD_REPO_PATH, 'tryon.jpg'),
        ]
        for path in possible_paths:
            if os.path.exists(path):
                # Copy to our output folder
                result_image = Image.open(path)
                result_image.save(output_path, quality=90)
                return output_path

        # If not found, check for any recent jpg files
        import glob
        recent_files = glob.glob(os.path.join(OOTD_REPO_PATH, '**', '*.jpg'), recursive=True)
        recent_files.sort(key=os.path.getmtime, reverse=True)
        if recent_files:
            result_image = Image.open(recent_files[0])
            result_image.save(output_path, quality=90)
            return output_path

        raise Exception("Could not find OOTDiffusion output file")
    except subprocess.TimeoutExpired:
        raise Exception("OOTDiffusion inference timed out")
    except Exception as e:
        raise Exception(f"OOTDiffusion error: {str(e)}")


def is_ootd_available() -> bool:
    """Check if OOTDiffusion is set up and available"""
    return os.path.exists(OOTD_RUN_SCRIPT) and os.path.exists(OOTD_CHECKPOINTS)


def save_uploaded_image(image: Image.Image, prefix: str) -> str:
    filename = f"{prefix}_{len(os.listdir(UPLOAD_FOLDER)) + 1}.jpg"
    path = os.path.join(UPLOAD_FOLDER, filename)
    image.save(path, quality=90)
    return path


def load_request_image(field_names):
    payload = None
    try:
        payload = request.get_json(force=True)
    except Exception:
        payload = None

    if payload:
        for field_name in field_names:
            value = payload.get(field_name)
            if isinstance(value, str) and value.startswith('data:image/'):
                return value

    for field_name in field_names:
        uploaded = request.files.get(field_name)
        if uploaded:
            image = Image.open(uploaded.stream).convert('RGB')
            buffered = io.BytesIO()
            image.save(buffered, format='JPEG', quality=90)
            data = base64.b64encode(buffered.getvalue()).decode('utf-8')
            return f'data:image/jpeg;base64,{data}'

    return None


@app.route('/try-on', methods=['POST'])
def generate_try_on():
    person_image = load_request_image(['person_image', 'customerImage', 'face_image'])
    garment_image = load_request_image(['garment_image', 'productImage', 'cloth_image', 'product_image'])

    if not person_image or not garment_image:
        return jsonify({'error': 'person_image and garment_image are required. You can send JSON base64 or multipart form files.'}), 400

    try:
        person = decode_data_uri(person_image)
        garment = decode_data_uri(garment_image)
    except Exception as exc:
        return jsonify({'error': f'Invalid image payload: {exc}'}), 400

    person_path = save_uploaded_image(person, 'person')
    garment_path = save_uploaded_image(garment, 'garment')

    # Get category from payload if available
    payload = None
    try:
        payload = request.get_json(force=True)
    except Exception:
        payload = {}
    category = payload.get('category', 'upper_body') if payload else 'upper_body'

    # Try real OOTDiffusion if available, else use placeholder
    if is_ootd_available():
        try:
            output_path = run_ootd_inference(person_path, garment_path, category)
            result_image = Image.open(output_path)
        except Exception as e:
            print(f"OOTDiffusion failed, falling back to placeholder: {e}")
            # Fallback to placeholder
            result_image = person.copy()
            result_image = ImageOps.grayscale(result_image).convert('RGB')
            overlay = Image.new('RGBA', result_image.size, (255, 255, 255, 0))
            draw = ImageDraw.Draw(overlay)
            draw.rectangle([(0, 0), (result_image.width, 52)], fill=(0, 0, 0, 190))
            draw.text((18, 14), 'OOTD FAILED - PLACEHOLDER', fill=(255, 255, 255, 255))
            result_image = Image.alpha_composite(result_image.convert('RGBA'), overlay).convert('RGB')
            result_image = result_image.filter(ImageFilter.SMOOTH)
            output_path = os.path.join(OUTPUT_FOLDER, f'fallback_{len(os.listdir(OUTPUT_FOLDER)) + 1}.jpg')
            result_image.save(output_path, quality=90)
    else:
        # Placeholder pipeline
        result_image = person.copy()
        result_image = ImageOps.grayscale(result_image).convert('RGB')
        overlay = Image.new('RGBA', result_image.size, (255, 255, 255, 0))
        draw = ImageDraw.Draw(overlay)
        draw.rectangle([(0, 0), (result_image.width, 52)], fill=(0, 0, 0, 190))
        draw.text((18, 14), 'LOCAL TRY-ON PLACEHOLDER', fill=(255, 255, 255, 255))
        result_image = Image.alpha_composite(result_image.convert('RGBA'), overlay).convert('RGB')
        result_image = result_image.filter(ImageFilter.SMOOTH)
        output_path = os.path.join(OUTPUT_FOLDER, f'result_{len(os.listdir(OUTPUT_FOLDER)) + 1}.jpg')
        result_image.save(output_path, quality=90)

    return jsonify({'imageUrl': encode_image_to_data_uri(result_image), 'generated_path': output_path})


@app.route('/health', methods=['GET'])
def health():
    ootd_status = "available" if is_ootd_available() else "not available"
    return jsonify({
        'status': 'ok',
        'message': 'Local try-on server is running.',
        'ootd_status': ootd_status,
        'ootd_repo_path': OOTD_REPO_PATH
    })


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=7860, debug=True)
