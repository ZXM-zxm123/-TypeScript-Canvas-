from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import db, User, Score
from sqlalchemy import desc

scores_bp = Blueprint('scores', __name__, url_prefix='/api/scores')

@scores_bp.route('', methods=['POST'])
@jwt_required()
def submit_score():
    data = request.get_json()
    
    if not data:
        return jsonify({
            'success': False,
            'message': '请求数据不能为空'
        }), 400
    
    score_value = data.get('score')
    level = data.get('level', 1)
    
    if score_value is None:
        return jsonify({
            'success': False,
            'message': '分数不能为空'
        }), 400
    
    try:
        score_value = int(score_value)
        level = int(level)
    except (ValueError, TypeError):
        return jsonify({
            'success': False,
            'message': '分数和关卡必须是整数'
        }), 400
    
    if score_value < 0:
        return jsonify({
            'success': False,
            'message': '分数不能为负数'
        }), 400
    
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    
    if not user:
        return jsonify({
            'success': False,
            'message': '用户不存在'
        }), 404
    
    score = Score(
        user_id=user_id,
        score=score_value,
        level=level
    )
    
    db.session.add(score)
    db.session.commit()
    
    return jsonify({
        'success': True,
        'message': '分数提交成功',
        'data': score.to_dict()
    }), 201

@scores_bp.route('/leaderboard', methods=['GET'])
def get_leaderboard():
    limit = request.args.get('limit', 10, type=int)
    level = request.args.get('level', type=int)
    
    limit = min(max(limit, 1), 100)
    
    query = Score.query.join(User)
    
    if level:
        query = query.filter(Score.level == level)
    
    scores = query.order_by(desc(Score.score)).limit(limit).all()
    
    result = []
    for score in scores:
        result.append({
            'id': score.id,
            'username': score.user.username,
            'score': score.score,
            'level': score.level,
            'created_at': score.created_at.isoformat()
        })
    
    return jsonify({
        'success': True,
        'data': result
    }), 200

@scores_bp.route('/my', methods=['GET'])
@jwt_required()
def get_my_scores():
    user_id = get_jwt_identity()
    limit = request.args.get('limit', 10, type=int)
    
    limit = min(max(limit, 1), 100)
    
    scores = Score.query.filter_by(
        user_id=user_id
    ).order_by(desc(Score.score)).limit(limit).all()
    
    result = [score.to_dict() for score in scores]
    
    return jsonify({
        'success': True,
        'data': result
    }), 200

@scores_bp.route('/highscore', methods=['GET'])
@jwt_required()
def get_highscore():
    user_id = get_jwt_identity()
    
    highscore = Score.query.filter_by(
        user_id=user_id
    ).order_by(desc(Score.score)).first()
    
    return jsonify({
        'success': True,
        'data': highscore.to_dict() if highscore else None
    }), 200
